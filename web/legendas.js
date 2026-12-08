// ---------- Legendas ao vivo (só PC) ----------
// Liga: abre uma janelinha flutuante (sempre por cima do vídeo), captura o áudio da aba/tela escolhida,
// corta nas pausas e transcreve no whisper local. Desliga: para tudo e libera a memória do transcritor.
// Palavras e frases têm as mesmas ações da Biblioteca: tradução, Sei/Aprender, salvar frase, ouvir, revisar.
const WHISPER = 'http://127.0.0.1:8178', CTRL = 'http://127.0.0.1:8179';
const LG = { on: false, ready: false, stream: null, ac: null, buf: [], rate: 48000, queue: [], busy: false, pip: null };
const isPC = !!navigator.mediaDevices?.getDisplayMedia && !matchMedia('(pointer: coarse)').matches;
document.querySelector('nav.tabs [data-v="vSubs"]').hidden = !isPC;

// Reamostra para 16 kHz (média simples) e monta um WAV mono 16-bit, o formato que o whisper lê.
function toWav(chunks, rate) {
  const n = chunks.reduce((a, c) => a + c.length, 0), all = new Float32Array(n);
  let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  const ratio = rate / 16000, len = Math.floor(n / ratio), pcm = new Int16Array(len);
  for (let i = 0; i < len; i++) {
    const a = Math.floor(i * ratio), b = Math.min(n, Math.floor((i + 1) * ratio));
    let s = 0; for (let j = a; j < b; j++) s += all[j];
    pcm[i] = Math.max(-1, Math.min(1, s / Math.max(1, b - a))) * 32767;
  }
  const v = new DataView(new ArrayBuffer(44 + pcm.length * 2)), str = (p, t) => [...t].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  new Int16Array(v.buffer, 44).set(pcm);
  return new Blob([v.buffer], { type: 'audio/wav' });
}
console.assert(toWav([new Float32Array(48000)], 48000).size === 44 + 32000, 'toWav: 1 s a 48 kHz vira 16000 amostras');

const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / (a.length || 1));
// whisper inventa "[Music]", "(applause)" e "Thank you." no silêncio: tira marcações e descarta pedaços sem fala
const cleanSub = t => t.replace(/\[[^\]]*\]|\([^)]*\)|♪/g, ' ').replace(/\s+/g, ' ').trim();
console.assert(cleanSub(' [Music] Hello (laughs) there ♪') === 'Hello there', 'cleanSub');
const bareWord = w => w.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '');
const ask = (url, opt) => fetch(url, { signal: AbortSignal.timeout(opt?.method ? 40000 : 1500), ...opt }).then(r => r.json()).catch(() => null);

function setToggle(on, msg) {
  $('lgToggle').setAttribute('aria-checked', on);
  $('lgToggle').querySelector('b').textContent = on ? 'Ligadas' : 'Desligadas';
  if (msg) $('lgStatus').textContent = msg;
}

async function renderSubs() {
  setToggle(LG.on);
  if (LG.on) return;
  const ctrl = await ask(CTRL + '/status'), direct = ctrl ? null : await ask(WHISPER + '/');
  $('lgSetup').hidden = !!(ctrl || direct);
  $('lgStatus').textContent = ctrl || direct
    ? (window.desktop ? 'Ligue as legendas e dê play em qualquer programa (Stremio, YouTube, VLC…). A legenda aparece por cima de tudo, embaixo da tela.' : 'Ligue as legendas, escolha a aba do vídeo e marque "Compartilhar áudio". A legenda aparece numa janelinha por cima do vídeo.')
    : 'O transcritor não está aberto.';
}

// Ligar precisa vir do clique: a janela flutuante e a escolha da aba pedem um gesto da pessoa.
// Na versão de PC (window.desktop) não há escolha: capta o som do sistema e a legenda é a camada transparente.
async function turnOn() {
  if (window.desktop) desktop.overlay(true); else openFloat(); // primeiro, enquanto o clique ainda vale
  let stream;
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, systemAudio: 'include' }); }
  catch { closeFloat(); return setToggle(false, 'Cancelado. Ligue de novo e escolha a aba do vídeo.'); }
  if (!stream.getAudioTracks().length) {
    stream.getTracks().forEach(t => t.stop()); closeFloat();
    return setToggle(false, 'Sem áudio: escolha uma aba (ou a tela inteira) e marque "Compartilhar áudio".');
  }
  if (window.desktop) stream.getVideoTracks().forEach(t => t.stop()); // só o som interessa
  LG.on = true; LG.ready = false; LG.stream = stream; LG.buf = []; LG.queue = []; LG.quiet = 0; LG.lat = 0; LG.lastPart = 0;
  LG.ac = new AudioContext(); LG.rate = LG.ac.sampleRate;
  const src = LG.ac.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
  const proc = LG.ac.createScriptProcessor(2048, 1, 1), mute = LG.ac.createGain();
  mute.gain.value = 0; // o som continua saindo pela própria aba; aqui só escutamos
  proc.onaudioprocess = e => onAudio(new Float32Array(e.inputBuffer.getChannelData(0)));
  src.connect(proc); proc.connect(mute); mute.connect(LG.ac.destination);
  stream.getAudioTracks().forEach(t => t.onended = turnOff); // "Parar de compartilhar" do navegador
  setToggle(true, 'Ligando o transcritor…');
  // o controle liga o whisper sob demanda; sem o controle, usa um whisper já aberto
  const r = await ask(CTRL + '/on', { method: 'POST' });
  LG.ready = !!(r?.on || await ask(WHISPER + '/'));
  if (!LG.on) return;
  if (!LG.ready) { turnOff(); return setToggle(false, 'Não consegui ligar o transcritor. Abra o Legendas.bat e tente de novo.'); }
  setToggle(true, 'Ouvindo. Pause o vídeo quando quiser e toque numa palavra.');
  pump();
}

function turnOff() {
  if (!LG.on) return;
  LG.on = LG.ready = false;
  LG.stream?.getTracks().forEach(t => t.stop());
  LG.ac?.close();
  LG.buf = []; LG.queue = [];
  closeFloat();
  fetch(CTRL + '/off', { method: 'POST' }).catch(() => {}); // libera a memória do transcritor
  renderSubs();
}

// Sincronia: a frase fecha na primeira pausa depois de 1,2 s (ou à força aos 5 s), e enquanto a pessoa ainda
// fala, a cada ~1 s o pedaço atual é transcrito como prévia. O atraso medido aparece no status.
function onAudio(block) {
  if (!LG.on || Date.now() < (LG.skipUntil || 0)) return; // não legenda a pronúncia que o próprio app tocou
  LG.buf.push(block);
  const secs = LG.buf.length * block.length / LG.rate;
  LG.quiet = rms(block) > 0.01 ? 0 : LG.quiet + block.length / LG.rate;
  // frase fecha na primeira pausa curta; no máximo 4,5 s (o transcritor olha só 5,1 s de áudio: -ac 256)
  if ((secs > 1 && LG.quiet > 0.25) || secs > 4.5) {
    const chunk = LG.buf; LG.buf = []; LG.quiet = 0;
    if (chunk.some(b => rms(b) > 0.015)) { LG.queue.push({ wav: toWav(chunk, LG.rate), end: performance.now(), final: true }); pump(); }
  } else if (secs > 0.6 && !LG.busy && !LG.queue.length && performance.now() - LG.lastPart > 600 && LG.buf.some(b => rms(b) > 0.015)) {
    LG.lastPart = performance.now();
    LG.queue.push({ wav: toWav(LG.buf, LG.rate), end: performance.now(), final: false }); pump();
  }
}

async function pump() {
  if (LG.busy || !LG.ready || !LG.queue.length) return;
  LG.busy = true;
  const item = LG.queue.shift(), fd = new FormData();
  fd.append('file', item.wav, 'chunk.wav'); fd.append('response_format', 'json'); fd.append('temperature', '0');
  try {
    const r = await fetch(WHISPER + '/inference', { method: 'POST', body: fd });
    const text = cleanSub((await r.json()).text || '');
    const ok = text && !/^(thank you|thanks for watching|you)\.?$/i.test(text);
    if (ok && LG.on) {
      const ms = performance.now() - item.end;
      LG.lat = LG.lat ? LG.lat * 0.7 + ms * 0.3 : ms; // média móvel do atraso depois da fala
      if (item.final) addLine(text); else showLine(text, '', true);
      $('lgStatus').textContent = `Ouvindo · atraso da legenda ≈ ${(LG.lat / 1000).toFixed(1).replace('.', ',')} s depois da fala. Pause e toque numa palavra.`;
    }
  } catch { $('lgStatus').textContent = 'O transcritor parou de responder. Desligue e ligue de novo.'; }
  LG.busy = false;
  const finals = LG.queue.filter(x => x.final); // prévia velha não vale mais; frase final atrasada demais é pulada
  LG.queue = finals.length > 2 ? finals.slice(-2) : finals.length ? finals : LG.queue.slice(-1);
  pump();
}

const wordsHtml = text => text.split(' ').map(w => `<span class="w" tabindex="0" data-w="${esc(bareWord(w).toLowerCase())}">${esc(w)}</span>`).join(' ');

// Voltar o vídeo repete o áudio: se a sequência de palavras já passou há pouco, reaproveita a frase de antes
// (mesmo texto na tela, sem linha nova no histórico). Compara pares de palavras seguidas, não palavras soltas.
const pairs = t => { const w = t.toLowerCase().match(/[a-z0-9']+/g) || []; return w.slice(1).map((x, i) => w[i] + ' ' + x); };
function replayOf(text) {
  const p = pairs(text); if (p.length < 3) return null; // frase curta ("Okay.") pode repetir de verdade
  const recent = (LG.recent || []).filter(r => Date.now() - r.t < 15 * 60e3);
  const all = new Set(recent.flatMap(r => r.p));
  if (p.filter(x => all.has(x)).length / p.length < 0.7) return null;
  let best = null, top = 0;
  for (const r of recent) { const sc = p.filter(x => r.p.includes(x)).length / p.length; if (sc > top) { top = sc; best = r; } }
  return top >= 0.7 ? best : { text, src: '' }; // pedaço entre duas frases: mostra, mas não guarda de novo
}
function addLine(text) {
  const again = replayOf(text);
  if (again) {
    showLine(again.text, again.src);
    if (again.el?.isConnected) { again.el.classList.remove('again'); void again.el.offsetWidth; again.el.classList.add('again'); }
    return;
  }
  const now = new Date(), time = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const src = `Legenda · ${now.toLocaleDateString('pt-BR')} ${time.slice(0, 5)}`;
  showLine(text, src);
  $('lgLog').insertAdjacentHTML('afterbegin', `<div class="lgl"><small>${time}</small><span class="s" data-src="${esc(src)}">${wordsHtml(text)}</span>
    <div class="lgact"><button data-a="say" aria-label="Ouvir a frase">🔊</button><button data-a="tr">Traduzir</button><button data-a="save">Salvar frase</button></div><div class="lgtr" hidden></div></div>`);
  LG.recent = [{ text, src, p: pairs(text), t: Date.now(), el: $('lgLog').firstElementChild }, ...(LG.recent || [])].slice(0, 40);
  paintWords();
}
function showLine(text, src, part) {
  $('lgNow').innerHTML = `<span class="s${part ? ' part' : ''}" data-src="${esc(src)}">${wordsHtml(text)}</span>`;
  floatLine(text, src, part);
}

// ---------- Janela flutuante (Document Picture-in-Picture: fica por cima de qualquer janela) ----------
async function openFloat() {
  if (!window.documentPictureInPicture || LG.pip) return;
  try {
    const w = LG.pip = await documentPictureInPicture.requestWindow({ width: 640, height: 92 }); // faixa fina: dá para arrastar e redimensionar
    [...document.styleSheets].forEach(s => { try { w.document.head.append(Object.assign(document.createElement('style'), { textContent: [...s.cssRules].map(r => r.cssText).join('\n') })); } catch { w.document.head.append(s.ownerNode.cloneNode(true)); } });
    w.document.documentElement.style.cssText = document.documentElement.style.cssText;
    w.document.body.className = 'lgpip';
    w.document.body.innerHTML = `<div id="fNow" class="lgnow">Ouvindo…</div><div id="fPop" class="fpop" hidden></div>`;
    w.document.body.addEventListener('click', floatClick);
    w.addEventListener('pagehide', () => { LG.pip = null; });
  } catch { LG.pip = null; } // navegador sem suporte: a legenda fica só na tela do app
}
function closeFloat() {
  if (window.desktop) { desktop.overlay(false); LG.ch.postMessage({ type: 'clear' }); }
  LG.pip?.close(); LG.pip = null;
}
function floatLine(text, src, part) {
  if (window.desktop) return LG.ch.postMessage({ type: 'line', text, src, part: !!part });
  const d = LG.pip?.document; if (!d) return;
  d.getElementById('fNow').innerHTML = `<span class="s" data-src="${esc(src)}">${wordsHtml(text)}</span>`;
  d.querySelectorAll('.w').forEach(el => { el.classList.toggle('known', st.words[el.dataset.w] === 'known'); el.classList.toggle('learning', st.words[el.dataset.w] === 'learning'); });
}
// Na janelinha, a tradução aparece numa faixa embaixo da legenda, com Sei/Aprender e ouvir
async function floatClick(e) {
  const d = LG.pip.document, fp = d.getElementById('fPop'), b = e.target.closest('button');
  if (b) {
    const s = LG.fsel;
    if (b.dataset.a === 'close') return (fp.hidden = true);
    if (b.dataset.a === 'say') sayWord(s.term);
    if (b.dataset.a === 'know') { st.words[s.term.toLowerCase()] = 'known'; save(); paintWords(); fp.hidden = true; }
    if (b.dataset.a === 'learn') { st.words[s.term.toLowerCase()] = 'learning'; addCard(s); save(); paintWords(); fp.hidden = true; }
    return floatLine(d.getElementById('fNow').textContent.trim(), s.src);
  }
  if (!e.target.classList.contains('w')) return;
  const term = bareWord(e.target.textContent), line = e.target.closest('.s');
  if (!term) return;
  LG.fsel = { term, ctx: line.textContent.trim(), kind: 'word', src: line.dataset.src };
  fp.hidden = false; // fica até a pessoa clicar no ✕
  fp.innerHTML = `<b>${esc(term)}</b> <span id="fTr">…</span><button data-a="say" aria-label="Ouvir">🔊</button><button data-a="know">Sei</button><button data-a="learn">Aprender</button><button data-a="close" class="fx" aria-label="Fechar">✕</button>`;
  sayWord(term);
  const tr = await translate(term);
  if (LG.fsel?.term === term) { LG.fsel.meaning = tr; d.getElementById('fTr').textContent = tr; }
}

// ---------- Ações na tela do app: palavra, seleção de frase e botões de cada linha ----------
$('lgToggle').onclick = () => LG.on ? turnOff() : turnOn();
$('lgClear').onclick = () => { LG.recent = []; $('lgLog').innerHTML = ''; $('lgNow').innerHTML = ''; };
$('lgRetry').onclick = renderSubs;
for (const id of ['lgNow', 'lgLog', 'vdSub', 'vdList']) {
  const el = $(id);
  el.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]'), row = e.target.closest('.lgl');
    if (a && row) {
      const s = row.querySelector('.s'), text = s.textContent.trim();
      if (a.dataset.a === 'say') play('', text);
      if (a.dataset.a === 'tr') { const t = row.querySelector('.lgtr'); t.hidden = !t.hidden; if (!t.textContent) t.textContent = await translate(text); }
      if (a.dataset.a === 'save') { addCard({ term: text, ctx: text, kind: 'phrase', meaning: await translate(text), src: s.dataset.src }); save(); a.textContent = '✓ Salva'; a.disabled = true; }
      return;
    }
    if (!e.target.classList.contains('w') || String(getSelection()).trim().includes(' ')) return;
    const word = bareWord(e.target.textContent), line = e.target.closest('.s');
    if (word) openPop(word, line.textContent.trim(), e.target.getBoundingClientRect(), 'word', line.dataset.src);
  });
  el.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('w')) e.target.click(); });
  el.addEventListener('mouseup', onSelect); // várias palavras selecionadas → traduz e salva a frase, igual à Biblioteca
}

// Camada transparente (versão de PC) pede tradução, pronúncia e Sei/Aprender por aqui
LG.ch = new BroadcastChannel('legendas');
LG.ch.onmessage = async ({ data: m }) => {
  if (m.type === 'tr') LG.ch.postMessage({ type: 'trres', term: m.term, tr: await translate(m.term) });
  if (m.type === 'say') { LG.skipUntil = Date.now() + 1500; sayWord(m.term); }
  if (m.type === 'know') { st.words[m.term.toLowerCase()] = 'known'; save(); paintWords(); }
  if (m.type === 'learn') { st.words[m.term.toLowerCase()] = 'learning'; addCard({ ...m, meaning: m.meaning || await translate(m.term) }); save(); paintWords(); }
};
player.addEventListener('play', () => { LG.skipUntil = Date.now() + 1500; }); // pronúncia tocada pelo app não vira legenda
