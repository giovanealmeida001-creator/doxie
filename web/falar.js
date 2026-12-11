// ---------- Falar: conversa com IA (Gemini) e shadowing ----------
// Cada pessoa cola a própria chave grátis do Google AI Studio; ela fica só neste aparelho (localStorage)
const GK = 'doxie-gemini';
const gKey = () => localStorage.getItem(GK) || '';
const GAPI = 'https://generativelanguage.googleapis.com/v1beta';
let gModels = null;

// Escolhe os modelos "flash" mais novos que a chave enxerga, para não quebrar quando o Google trocar os nomes
function ordenaModelos(list) {
  const ruim = /image|tts|live|audio|embed|exp|thinking|robotics|computer|native|learnlm|gemma/;
  const ver = n => +(n.match(/gemini-(\d+(?:\.\d+)?)/) || [0, 0])[1];
  const peso = n => (/latest/.test(n) ? -1 : 0) + (/flash/.test(n) ? 0 : 2) + (/lite/.test(n) ? 1 : 0) + (/preview/.test(n) ? 0.5 : 0);
  return list.filter(m => m.supportedGenerationMethods?.includes('generateContent'))
    .map(m => m.name.replace('models/', '')).filter(n => /^gemini-/.test(n) && !ruim.test(n))
    .sort((a, b) => peso(a) - peso(b) || ver(b) - ver(a));
}
console.assert(ordenaModelos([
  { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
  { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
  { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
  { name: 'models/gemini-2.5-flash-image', supportedGenerationMethods: ['generateContent'] },
  { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
])[0] === 'gemini-2.5-flash', 'ordenaModelos');
console.assert(ordenaModelos([{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }])[0] === 'gemini-flash-latest', 'latest primeiro');

async function gemini(contents, system, schema) {
  const key = gKey();
  if (!key) throw new Error('sem chave');
  const h = { 'x-goog-api-key': key, 'Content-Type': 'application/json' };
  if (!gModels) {
    const r = await fetch(`${GAPI}/models?pageSize=200`, { headers: h, signal: AbortSignal.timeout(15000) });
    if (r.status === 400 || r.status === 403) throw new Error('chave inválida');
    const fora = JSON.parse(localStorage.getItem(GK + '-fora') || '[]'); // modelos que o Google já desligou para esta chave
    gModels = ordenaModelos((await r.json()).models || []).filter(m => !fora.includes(m)).slice(0, 8);
    console.warn('Gemini modelos:', gModels.join(', '));
  }
  const bom = localStorage.getItem(GK + '-modelo'); // o que respondeu da última vez vai na frente, a cada pedido
  if (gModels.includes(bom)) gModels = [bom, ...gModels.filter(m => m !== bom)];
  // conversa precisa de resposta rápida: pensamento curto (cada família do Gemini tem seu jeito de pedir isso)
  // os apelidos "-latest" também são da família nova: pensamento mínimo (o log mostrou 5 a 9 s sem esse ajuste)
  const pensa = m => /^gemini-2\.5-flash/.test(m) ? { thinkingBudget: 0 } : /-latest$/.test(m) || (/^gemini-\d/.test(m) && +m.match(/\d+/)[0] >= 3) ? { thinkingLevel: 'minimal' } : null;
  const corpo = (m, semPensa) => JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents,
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.7, ...(!semPensa && pensa(m) ? { thinkingConfig: pensa(m) } : {}) } });
  if (!gModels.length) { gModels = null; throw new Error('essa chave não tem acesso a nenhum modelo de texto do Gemini'); }
  // cota grátis acaba por modelo e só volta no dia seguinte: quem deu 429 hoje fica para o fim da fila (o log mostrou 3 a 4 s perdidos testando esses)
  const hoje = new Date().toISOString().slice(0, 10), sc = JSON.parse(localStorage.getItem(GK + '-sem-cota') || '{}');
  const semCota = sc.dia === hoje ? sc.m || [] : [];
  const marcaSemCota = m => { semCota.includes(m) || semCota.push(m); localStorage.setItem(GK + '-sem-cota', JSON.stringify({ dia: hoje, m: semCota })); };
  const fila = [...gModels.filter(m => !semCota.includes(m)), ...gModels.filter(m => semCota.includes(m))];
  const falhas = [], inicio = Date.now(), corta = new AbortController();
  // um pedido: devolve o JSON da resposta ou lança {m, s, msg} para tentar outro modelo
  const tenta = async m => {
    const t0 = Date.now();
    // modelo sobrecarregado não pode prender a pessoa: 12 s e passa para o próximo
    const pede = semPensa => fetch(`${GAPI}/models/${m}:generateContent`, { method: 'POST', headers: h, body: corpo(m, semPensa), signal: AbortSignal.any ? AbortSignal.any([corta.signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000) }); // WebView antigo: sem cancelar o perdedor
    let r;
    try {
      r = await pede(false);
      if (r.status === 400 && /think/i.test(await r.clone().text())) r = await pede(true); // modelo não aceita o ajuste de pensamento
    } catch (e) { throw { m, s: 'sem resposta', msg: e.name === 'TimeoutError' ? 'demorou mais de 12 s' : e.message }; }
    if (r.status === 429 || r.status === 404 || r.status >= 500) {
      const e = await r.json().catch(() => ({}));
      if (r.status === 429) marcaSemCota(m);
      if (r.status === 404) { // "no longer available... use models/X": esquece este e tenta o que o Google indicou
        localStorage.setItem(GK + '-fora', JSON.stringify([...new Set([...JSON.parse(localStorage.getItem(GK + '-fora') || '[]'), m])]));
        const novo = /models\/([\w.-]+)/.exec((e.error?.message || '').split('use ')[1] || '')?.[1];
        if (novo && !gModels.includes(novo)) { gModels.push(novo); fila.push(novo); }
      }
      throw { m, s: r.status, msg: e.error?.message || '' };
    }
    const j = await r.json();
    if (!r.ok) throw Object.assign(new Error(j.error?.message || r.status), { fatal: true });
    const txt = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text).join('');
    console.warn('Gemini ok', m, Date.now() - t0, 'ms', j.candidates?.[0]?.finishReason);
    localStorage.setItem(GK + '-modelo', m);
    if (!txt) throw Object.assign(new Error('o Gemini não respondeu (bloqueio de conteúdo)'), { fatal: true });
    try { return JSON.parse(txt); } catch { throw Object.assign(new Error('resposta cortada do Gemini (' + (j.candidates?.[0]?.finishReason || '?') + ')'), { fatal: true }); }
  };
  // um modelo de cada vez, mas se ele passar de 4 s sem responder, pergunta ao próximo junto e fica com quem responder primeiro
  return new Promise((ok, erro) => {
    let vivos = 0, acabou = false;
    const termina = (fn, v) => { if (!acabou) { acabou = true; corta.abort(); fn(v); } };
    const desiste = () => {
      if (falhas.every(f => f.s === 429)) return termina(erro, new Error('limite grátis do Gemini atingido; tente daqui a um minuto'));
      const f = falhas.find(f => f.s !== 429) || {};
      termina(erro, new Error(`o Gemini não respondeu (${f.m} ${f.s}: ${(f.msg || '').slice(0, 160)})`));
    };
    const proximo = () => {
      if (acabou) return;
      const m = Date.now() - inicio < 40000 && fila.shift(); // no máximo ~40 s esperando no total
      if (!m) return vivos || desiste();
      vivos++;
      const reforco = setTimeout(proximo, 4000);
      tenta(m).then(v => termina(ok, v), e => {
        vivos--; clearTimeout(reforco);
        if (e.fatal) return termina(erro, e);
        if (!acabou) { falhas.push(e); console.warn('Gemini', e.m, e.s, e.msg); }
        proximo();
      });
    };
    proximo();
  });
}

// ---------- Microfone: grava, devolve o blob para tocar e o WAV 16 kHz para o Gemini ----------
const MIC = { rec: null };
async function gravar() {
  const id = localStorage.getItem(GK + '-mic');
  const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { ideal: id } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const chunks = [];
  MIC.stream = s; MIC.pico = 0;
  // medidor: o botão pulsa com o volume e MIC.pico diz depois se algum som chegou
  const ac = new AudioContext(), an = ac.createAnalyser(), buf = new Float32Array(1024);
  ac.createMediaStreamSource(s).connect(an);
  const tick = setInterval(() => { an.getFloatTimeDomainData(buf); const v = rms(buf); MIC.pico = Math.max(MIC.pico, v);
    document.documentElement.style.setProperty('--nv', Math.min(1, v * 12).toFixed(2)); }, 80);
  MIC.rec = new MediaRecorder(s);
  MIC.rec.ondataavailable = e => chunks.push(e.data);
  MIC.pronto = new Promise(ok => MIC.rec.onstop = async () => {
    s.getTracks().forEach(t => t.stop()); clearInterval(tick); ac.close();
    document.documentElement.style.setProperty('--nv', 0);
    const blob = new Blob(chunks, { type: MIC.rec.mimeType });
    const buf = await new AudioContext().decodeAudioData(await blob.arrayBuffer());
    const wav = toWav([buf.getChannelData(0)], buf.sampleRate); // toWav vem do legendas.js
    ok({ blob, wav, seg: buf.duration, mudo: MIC.pico < 0.004 });
  });
  MIC.rec.start();
}
const parar = () => { MIC.rec?.state === 'recording' && MIC.rec.stop(); return MIC.pronto; };
const b64 = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.readAsDataURL(blob); });
const audioPart = async wav => ({ inline_data: { mime_type: 'audio/wav', data: await b64(wav) } });
const SEM_SOM = 'Não chegou som nenhum desse microfone. Escolha outro em "Microfone", logo abaixo, e tente de novo.';
const micErro = e => /Permission|NotAllowed/i.test(e.name + e.message) ? 'O app não tem acesso ao microfone.' : 'Microfone não encontrado.';

// Lista os microfones; o escolhido fica salvo (o padrão do Windows às vezes é um microfone mudo)
async function listaMics() {
  const sel = $('fMicSel'), atual = localStorage.getItem(GK + '-mic') || '';
  const ds = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'audioinput' && !/^(default|communications)$/.test(d.deviceId));
  sel.innerHTML = '<option value="">Padrão do sistema</option>' + ds.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Microfone ' + (i + 1))}</option>`).join('');
  sel.value = ds.some(d => d.deviceId === atual) ? atual : '';
}
$('fMicSel').onchange = e => e.target.value ? localStorage.setItem(GK + '-mic', e.target.value) : localStorage.removeItem(GK + '-mic');

// ---------- Tela ----------
let falarModo = 'conversa';
function renderFalar() {
  $('fTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === falarModo));
  $('fKey').hidden = !!gKey(); $('fKeyInfo').hidden = !gKey(); $('fSemChave').hidden = !!gKey(); $('fMicBox').hidden = !gKey(); listaMics(); if (!falaAI.quente) falaAI.quente = window.desktop?.voz?.('Hi').catch(() => 0); // abre a conexão da voz antes da 1ª resposta
  renderOssos();
  $('fConversa').hidden = !gKey() || falarModo !== 'conversa';
  $('fRedacao').hidden = !gKey() || falarModo !== 'redacao';
  if (gKey() && falarModo === 'redacao') rdMostra();
  $('fShadow').hidden = !gKey() || falarModo !== 'shadow';
  if (gKey() && falarModo === 'shadow' && !SH.s) shNova();
  if (gKey() && falarModo === 'conversa' && !CV.hist.length) cvTema(CV.tema);
}
$('fTabs').onclick = e => { const m = e.target.closest('button')?.dataset.m; if (m) { micSolta(); falarModo = m; renderFalar(); } };
$('fKeySave').onclick = async () => {
  const k = $('fKeyIn').value.trim(), msg = $('fKeyMsg');
  // o Google tem chaves antigas (AIza…) e novas (AQ.…): em vez de adivinhar o formato, testa a chave de verdade
  if (!/^[\w.-]{20,}$/.test(k)) { msg.textContent = 'Cole a chave inteira, sem espaços.'; return; }
  msg.textContent = 'Testando a chave…';
  try {
    const r = await fetch(`${GAPI}/models?pageSize=1`, { headers: { 'x-goog-api-key': k }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) { msg.textContent = r.status === 429 ? 'A chave existe, mas o limite grátis acabou por agora. Tente daqui a pouco.' : 'O Google recusou essa chave. Confira se copiou ela inteira no AI Studio.'; return; }
  } catch { msg.textContent = 'Sem internet para testar a chave agora.'; return; }
  msg.textContent = '';
  localStorage.setItem(GK, k); $('fKeyIn').value = ''; gModels = null; renderFalar(); ajMostra();
};
$('fKeyOff').onclick = () => { localStorage.removeItem(GK); gModels = null; CV.hist = []; renderFalar(); ajMostra(); };

// ---------- Conversa ----------
const TEMAS = {
  livre: ['Conversa livre', 'Talk about anything the learner wants. Start by asking how their day is going.'],
  apresentar: ['Se apresentar', 'You just met the learner at a party. Ask their name, where they are from and what they do.'],
  restaurante: ['No restaurante', 'You are a waiter in a restaurant. The learner is the customer ordering food.'],
  viagem: ['Aeroporto e hotel', 'You work at an airport check-in desk, then at a hotel reception. The learner is a traveler.'],
  entrevista: ['Entrevista de emprego', 'You are interviewing the learner for a job. Ask one question at a time.'],
  compras: ['Fazendo compras', 'You are a shop assistant in a clothes store. The learner is shopping.'],
};
const CV = { tema: 'livre', hist: [], ocupado: false };
const CV_SCHEMA = { type: 'OBJECT', properties: {
  heard: { type: 'STRING', description: 'exactly what the learner said or wrote (transcribe audio literally, keep their mistakes)' },
  fix: { type: 'STRING', description: 'natural corrected English version of what the learner said, or empty string if it was already correct' },
  tip_pt: { type: 'STRING', description: 'one short explanation in Brazilian Portuguese of the main mistake, or empty string' },
  reply: { type: 'STRING', description: 'your reply in English' },
  reply_pt: { type: 'STRING', description: 'your reply translated to Brazilian Portuguese' },
  new_words: { type: 'ARRAY', description: 'only when the learner wrote or said something in Portuguese (or asked how to say something): the 1-3 key English words or short expressions they did not know, as used in "fix"; otherwise empty',
    items: { type: 'OBJECT', properties: { en: { type: 'STRING' }, pt: { type: 'STRING' } }, required: ['en', 'pt'] } },
}, required: ['heard', 'fix', 'tip_pt', 'reply', 'reply_pt', 'new_words'] };
const cvSystem = () => `You are Doxie, a friendly dachshund who is an English conversation tutor for a Brazilian learner at CEFR level ${st.level === 'PDF' ? 'B1' : st.level}.
Scenario: ${TEMAS[CV.tema][1]}
Keep each reply to 1-3 short sentences using vocabulary for that level, and usually end with a question so the learner keeps talking.
If the learner writes or speaks Portuguese, show in "fix" how to say it in English and keep going.
Only correct real mistakes (grammar, wrong word, unnatural phrasing); ignore capitalization and punctuation in speech.
If the learner's message is the single word START, it is not from them: just open the conversation and leave heard, fix and tip_pt empty.`;

// No PC fala com a voz natural dos textos; sem ela (celular, sem internet) o play() do app.js usa a voz do sistema
// Fala frase por frase: a 1ª sai rápido e a próxima é preparada enquanto a atual toca
// marca(i): destaca a frase i no chat enquanto ela é falada (-1 = nenhuma)
async function falaAI(t, fim, marca = () => {}) {
  const vez = falaAI.n = (falaAI.n || 0) + 1; // uma fala nova cancela a anterior
  const frases = sentences(t).map(s => s.trim()); if (!frases.length) frases.push(t);
  const voz = s => { const t0 = Date.now(); // demorou mais de 10 s (servidor da Microsoft): essa frase vai na voz do sistema
    return Promise.race([window.desktop?.voz?.(s, 'doxie').catch(() => null), new Promise(ok => setTimeout(ok, 10000, null))])
      .then(m => (console.warn(m ? `Voz natural ${Date.now() - t0} ms` : 'Voz natural falhou: voz do sistema'), m)); };
  const audios = window.desktop?.voz ? frases.map(voz) : []; // todas as frases já começam a ser geradas, em paralelo
  for (let i = 0; i < frases.length; i++) {
    const mp3 = await audios[i];
    if (vez !== falaAI.n) return;
    const url = mp3 ? URL.createObjectURL(new Blob([mp3], { type: 'audio/mpeg' })) : '';
    marca(i);
    await new Promise(ok => play(url, frases[i], ok, null, 'm'));
    if (url) URL.revokeObjectURL(url);
    if (vez !== falaAI.n) return;
  }
  marca(-1); fim?.();
}
const marcaMsg = idx => i => document.querySelectorAll(`#fLog [data-m="${idx}"] [data-f]`).forEach(e => e.classList.toggle('falando', +e.dataset.f === i));
// cada palavra é tocável (tradução e Aprender, igual aos textos); wordsHtml vem do legendas.js
const CV_SRC = 'Conversa com o Doxie';
const frasesHtml = t => { const f = sentences(t).map(x => x.trim()); return (f.length ? f : [t]).map((x, k) => `<span class="s" data-f="${k}" data-src="${CV_SRC}">${wordsHtml(x)}</span>`).join(' '); };

// ---------- Viva voz: o Doxie fala, depois escuta sozinho e envia quando você para de falar ----------
const VV = { on: false, timer: 0 };
const vvStatus = t => { $('fVVst').textContent = t; $('fVVst').hidden = !VV.on; };
function vvParar(msg) {
  VV.on = false; clearInterval(VV.timer); VV.ctx?.close(); VV.ctx = null;
  if (MIC.rec?.state === 'recording') { MIC.rec.onstop = () => MIC.stream.getTracks().forEach(t => t.stop()); MIC.rec.stop(); }
  speechSynthesis.cancel(); player.pause();
  $('fVV').classList.remove('rec'); $('fVV').textContent = '🎧 Viva voz';
  vvStatus(''); if (msg) $('fErr').textContent = msg;
}
// Quando a fala começa e depois fica 1,3 s em silêncio, a vez passa para o Doxie
async function vvOuvir() {
  if (!VV.on) return;
  try { await gravar(); } catch (e) { return vvParar(micErro(e)); }
  vvStatus('Pode falar, o Doxie está ouvindo…');
  VV.ctx = new AudioContext();
  const an = VV.ctx.createAnalyser(); an.fftSize = 2048;
  VV.ctx.createMediaStreamSource(MIC.stream).connect(an);
  const buf = new Float32Array(an.fftSize);
  let falou = false, silencio = 0, total = 0;
  VV.timer = setInterval(async () => {
    an.getFloatTimeDomainData(buf); total += 100;
    if (rms(buf) > 0.02) { falou = true; silencio = 0; } else silencio += 100; // rms() vem do legendas.js
    if (!(falou && silencio > 1300) && total < 30000) return;
    clearInterval(VV.timer); VV.ctx?.close(); VV.ctx = null;
    const { wav, seg, mudo } = await parar();
    if (!VV.on) return;
    if (mudo) return vvParar(SEM_SOM);
    if (!falou || seg < 0.6) return vvOuvir(); // ninguém falou: continua ouvindo
    vvStatus('Doxie está pensando…');
    cvEnvia(await audioPart(wav));
  }, 100);
}
$('fVV').onclick = () => {
  if (VV.on) return vvParar();
  if (MIC.rec?.state === 'recording') return;
  VV.on = true; $('fErr').textContent = '';
  $('fVV').classList.add('rec'); $('fVV').textContent = '■ Parar viva voz';
  vvOuvir();
};
// Trocar de modo, de aba ou sair do app: descarta a gravação em andamento e cala o Doxie
// (antes, a gravação da conversa continuava e o "Gravar" das frases parava ela, misturando tudo)
function micSolta() {
  if (VV.on) vvParar();
  if (MIC.rec?.state === 'recording') { MIC.rec.onstop = () => MIC.stream.getTracks().forEach(t => t.stop()); MIC.rec.stop(); }
  falaAI.n = (falaAI.n || 0) + 1; speechSynthesis.cancel();
  $('fMic').classList.remove('rec'); $('fMic').textContent = '🎤';
  $('shRec').classList.remove('rec'); $('shRec').textContent = '● Gravar';
}
window.micSolta = micSolta;
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', micSolta));
function cvRender() {
  $('fLog').innerHTML = CV.hist.map((m, i) => m.role === 'model'
    ? `<div class="fmsg ai" data-m="${i}"><img src="${DX('falando')}" alt=""><div><p>${frasesHtml(m.text)}</p><small hidden>${esc(m.pt)}</small>
        <span><button data-say="${i}" aria-label="Ouvir">🔊</button><button data-pt="${i}">PT</button></span></div></div>`
    : `<div class="fmsg eu"><div><p><span class="s" data-src="${CV_SRC}">${wordsHtml(m.text)}</span></p>${m.fix ? `<p class="ffix">✓ ${esc(m.fix)}</p>${m.tip ? `<small>${esc(m.tip)}</small>` : ''}` : ''}${m.cartoes?.length ? `<p class="fcartao">🃏 Virou cartão: ${esc(m.cartoes.join(', '))}</p>` : ''}</div></div>`).join('')
    + (CV.ocupado && CV.audio ? '<div class="fmsg eu"><div><p class="muted">🎤 Escrevendo o que você falou…</p></div></div>' : '')
    + (CV.ocupado ? `<div class="fmsg ai"><img src="${DX('pensando')}" alt=""><div><p class="muted">Doxie está pensando…</p></div></div>` : '');
  $('fLog').lastElementChild?.scrollIntoView({ block: 'nearest' });
  $('fTemas').innerHTML = Object.entries(TEMAS).map(([k, [n]]) => `<button data-t="${k}" class="${k === CV.tema ? 'on' : ''}">${n}</button>`).join('');
}
$('fTemas').onclick = e => { const t = e.target.closest('button')?.dataset.t; if (t) cvTema(t); };
$('fLog').onclick = e => {
  const s = e.target.closest('[data-say]'), p = e.target.closest('[data-pt]');
  if (s) falaAI(CV.hist[s.dataset.say].text, null, marcaMsg(s.dataset.say));
  if (p) { const sm = p.closest('div').querySelector('small'); sm.hidden = !sm.hidden; }
  if (!e.target.classList.contains('w') || String(getSelection()).trim().includes(' ')) return;
  const word = bareWord(e.target.textContent), line = e.target.closest('.s');
  if (word) openPop(word, line.textContent.trim(), e.target.getBoundingClientRect(), 'word', CV_SRC);
};
$('fLog').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('w')) e.target.click(); });
$('fLog').addEventListener('mouseup', onSelect); // várias palavras → traduz e salva a frase
function cvTema(t) { if (VV.on) vvParar(); CV.tema = t; CV.hist = []; cvEnvia({ text: 'START' }); }

// part: {text} ou {inline_data}; START abre a conversa sem aparecer como fala da pessoa
async function cvEnvia(part) {
  if (CV.ocupado) return;
  CV.ocupado = true; CV.audio = !!part.inline_data; $('fErr').textContent = ''; cvRender();
  window.desktop?.voz?.('Hi').catch(() => 0); // reabre a conexão da voz enquanto o Gemini pensa (ela cai quando fica parada)
  // histórico: as falas da pessoa vão como texto (o que foi ouvido), para não reenviar áudio
  // o Gemini exige começar por 'user': o START abre toda conversa
  const contents = [{ role: 'user', parts: [{ text: 'START' }] }, ...CV.hist.slice(-20).map(m => ({ role: m.role, parts: [{ text: m.text }] }))];
  if (part.text !== 'START') contents.push({ role: 'user', parts: [part] });
  try {
    const r = await gemini(contents, cvSystem(), CV_SCHEMA);
    // o microfone pegou a voz do próprio Doxie saindo da caixa de som: descarta e volta a ouvir
    const ultima = CV.hist.findLast(m => m.role === 'model')?.text || '';
    if (part.inline_data && ecoDoDoxie(ultima, r.heard)) {
      CV.ocupado = false; cvRender();
      return VV.on ? vvOuvir() : ($('fErr').textContent = 'Ouvi só a voz do Doxie. Use fone de ouvido ou abaixe o volume e fale de novo.');
    }
    if (part.text !== 'START') {
      // "não sei dizer": o que a pessoa escreveu em português vira cartão, com a frase certa de exemplo
      const novas = (r.new_words || []).filter(w => w.en && !st.cards.some(c => c.term.toLowerCase() === w.en.toLowerCase()));
      for (const w of novas) addCard({ term: w.en, ctx: r.fix || w.en, kind: w.en.includes(' ') ? 'expr' : 'word', meaning: w.pt, src: CV_SRC });
      CV.hist.push({ role: 'user', text: r.heard || part.text || '…', fix: r.fix, tip: r.tip_pt, cartoes: novas.map(w => w.en) });
      usouPalavras(r.heard || part.text, r.fix);
      ponto('fala');
    }
    CV.hist.push({ role: 'model', text: r.reply, pt: r.reply_pt });
    if (VV.on) vvStatus('Doxie está falando…');
    falaAI(r.reply, VV.on ? () => setTimeout(vvOuvir, 700) : null, marcaMsg(CV.hist.length - 1)); // pausa: o som da caixa (e do Bluetooth) termina depois do "fim"
  } catch (e) {
    if (VV.on) vvParar();
    $('fErr').textContent = e.message === 'chave inválida' ? 'A chave do Gemini não funcionou. Troque a chave abaixo.' : 'Não deu para falar com o Doxie: ' + e.message;
  }
  CV.ocupado = false; cvRender();
}
$('fForm').onsubmit = e => { e.preventDefault(); const t = $('fIn').value.trim(); if (t) { $('fIn').value = ''; cvEnvia({ text: t }); } };
$('fMic').onclick = async () => {
  const b = $('fMic');
  if (VV.on) return;
  if (MIC.rec?.state === 'recording') {
    b.classList.remove('rec'); b.textContent = '🎤';
    const { wav, seg, mudo } = await parar();
    if (mudo) return $('fErr').textContent = SEM_SOM;
    if (seg > 0.6) cvEnvia(await audioPart(wav));
    return;
  }
  try { await gravar(); b.classList.add('rec'); b.textContent = '■'; }
  catch (e) { $('fErr').textContent = micErro(e); }
};

// ---------- Redação do dia: escrever um pouco todo dia e ver cada erro corrigido e explicado ----------
const RD_TEMAS = ['Conte como foi o seu dia de ontem, do café da manhã até a hora de dormir.', 'Descreva a sua casa e o cômodo de que você mais gosta.',
  'Conte uma viagem que você fez ou que gostaria de fazer.', 'Fale sobre uma pessoa da sua família ou um amigo importante para você.',
  'Qual é o seu filme ou série favorito? Conte a história e por que você gosta.', 'Descreva o seu trabalho ou os seus estudos: o que você faz num dia normal?',
  'Conte uma situação engraçada ou difícil que aconteceu com você.', 'Quais são os seus planos para o próximo ano?'];
const RD = { extra: 0 };
const rdMeta = () => ({ A1: 40, A2: 60, B1: 100, B2: 150 })[st.level] || 200;
const rdChave = 'doxie-redacao';
function rdTema() { // o texto de hoje do plano vira tema; "Outro tema" passa para os temas fixos
  const id = typeof agenda === 'function' && agenda().texto, t = id && Object.values(LIB).flat().find(x => x.id === id);
  if (t && !RD.extra) return `Leia o texto de hoje, “${t.title}”, e escreva sobre algo parecido que aconteceu com você (ou invente!).`;
  return RD_TEMAS[(+dia().slice(8) + RD.extra) % RD_TEMAS.length];
}
function rdMostra() {
  $('rdTema').textContent = '📝 ' + rdTema();
  if (!$('rdTxt').value) $('rdTxt').value = localStorage.getItem(rdChave) || '';
  rdConta();
}
function rdConta() {
  const n = palavrasEn($('rdTxt').value).length, meta = rdMeta();
  $('rdCont').textContent = `${n} palavra${n === 1 ? '' : 's'} · meta de hoje: ${meta}`;
  $('rdCorrigir').disabled = n < Math.min(20, meta);
}
$('rdTxt').addEventListener('input', () => { localStorage.setItem(rdChave, $('rdTxt').value); rdConta(); });
$('rdOutro').onclick = () => { RD.extra++; rdMostra(); };
const RD_SCHEMA = { type: 'OBJECT', properties: {
  corrected: { type: 'STRING', description: 'the full text corrected, keeping the learner\'s ideas, words and style; only fix real mistakes' },
  errors: { type: 'ARRAY', items: { type: 'OBJECT', properties: {
    wrong: { type: 'STRING', description: 'the wrong words exactly as the learner wrote them' },
    right: { type: 'STRING', description: 'the corrected words' },
    why_pt: { type: 'STRING', description: 'short explanation of the rule in Brazilian Portuguese' } }, required: ['wrong', 'right', 'why_pt'] } },
  comment_pt: { type: 'STRING', description: 'two short encouraging sentences in Brazilian Portuguese: what was good and the one thing to practice next' },
}, required: ['corrected', 'errors', 'comment_pt'] };
$('rdCorrigir').onclick = async () => {
  const txt = $('rdTxt').value.trim(), b = $('rdCorrigir');
  b.disabled = true; b.textContent = 'Corrigindo…'; $('rdErr').textContent = '';
  try {
    const r = await gemini([{ role: 'user', parts: [{ text: txt }] }],
      `You are Doxie, an English writing tutor for a Brazilian learner at CEFR level ${st.level === 'PDF' ? 'B1' : st.level}. Correct the learner's text. List every real mistake (grammar, wrong word, unnatural phrasing) once, in order; ignore style choices that are correct. If a part is written in Portuguese, translate it into English in "corrected" and list it as an error.`, RD_SCHEMA);
    usouPalavras(txt, r.corrected); ponto('texto');
    (st.redacoes ||= []).push({ dia: dia(), tema: rdTema(), texto: txt, corrigido: r.corrected, erros: r.errors });
    st.redacoes = st.redacoes.slice(-30); save();
    localStorage.removeItem(rdChave);
    RD.r = r; rdResultado();
  } catch (e) { $('rdErr').textContent = e.message === 'chave inválida' ? 'A chave do Gemini não funcionou. Troque a chave na aba Chave da IA.' : 'Não deu para corrigir agora: ' + e.message; }
  b.textContent = 'Corrigir'; rdConta();
};
function rdResultado() {
  const r = RD.r, ers = r.errors || [];
  $('rdRes').innerHTML = `<p>🐶 ${esc(r.comment_pt)}</p><h3>Seu texto corrigido</h3><p class="rdcerto"><span class="s" data-src="Redação do dia">${wordsHtml(r.corrected)}</span></p>
    ${ers.length ? `<h3>${ers.length} correç${ers.length === 1 ? 'ão' : 'ões'}</h3><ol class="rderros">${ers.map(e => `<li><s>${esc(e.wrong)}</s> → <b>${esc(e.right)}</b><small>${esc(e.why_pt)}</small></li>`).join('')}</ol>
    <button id="rdCartoes">🃏 Salvar as correções como cartões</button>` : '<p>Nenhum erro. Perfeito! 🦴</p>'}`;
}
$('rdRes').addEventListener('click', e => {
  if (e.target.id === 'rdCartoes') {
    const frases = sentences(RD.r.corrected);
    for (const x of RD.r.errors) addCard({ term: x.right, ctx: frases.find(f => f.includes(x.right))?.trim() || RD.r.corrected, kind: 'phrase', meaning: `${x.wrong} → ${x.right}: ${x.why_pt}`, src: 'Redação do dia' });
    save(); e.target.textContent = '✓ Salvas'; e.target.disabled = true; return;
  }
  if (!e.target.classList.contains('w') || String(getSelection()).trim().includes(' ')) return;
  const w = bareWord(e.target.textContent), line = e.target.closest('.s');
  if (w) openPop(w, line.textContent.trim(), e.target.getBoundingClientRect(), 'word', 'Redação do dia');
});

// ---------- Shadowing: ouvir uma frase, repetir, comparar palavra por palavra ----------
const SH = { s: null, minha: null };
const limpa = s => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
// Para cada palavra da frase-alvo, diz se ela aparece na fala, na ordem (maior subsequência comum)
function compara(alvo, fala) {
  const a = limpa(alvo), b = limpa(fala);
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--)
    L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = []; let i = 0, j = 0;
  while (i < a.length) {
    if (j < b.length && a[i] === b[j]) { ok.push(true); i++; j++; }
    else if (j < b.length && L[i][j + 1] >= L[i + 1][j]) j++;
    else { ok.push(false); i++; }
  }
  return { palavras: a, ok, nota: a.length ? ok.filter(Boolean).length / a.length : 0 };
}
console.assert(compara('I live in a small apartment.', 'I leave in small apartment').ok.join() === 'true,false,true,false,true,true', 'compara');
// Eco: a maior parte do que foi "ouvido" são palavras da última fala do Doxie, na ordem
const ecoDoDoxie = (ultima, ouvido) => { const n = limpa(ouvido || '').length;
  return n >= 2 && compara(ouvido, ultima).nota >= 0.7; };
console.assert(ecoDoDoxie('Woof! Hi there! How is your day going so far?', 'hi there how is your day going') && !ecoDoDoxie('How is your day going?', 'I am doing splendidly thanks'), 'ecoDoDoxie');


function shNova() {
  const lv = LEVELS.includes(st.level) && LIB[st.level]?.length ? st.level : 'A1';
  const op = [];
  const doDia = (LIB[lv] || []).filter(t => t.id === SH.texto); // estudo guiado: frases do texto do dia
  for (const t of doDia.length ? doDia : LIB[lv] || []) {
    const fr = t.text.split(/\n+/).filter(p => p.trim()).flatMap(sentences);
    fr.forEach((s, i) => { const n = s.split(/\s+/).length; if (n >= 4 && n <= 16) op.push({ t, s: s.trim(), i }); });
  }
  SH.s = op[Math.floor(Math.random() * op.length)] || { t: { id: '', title: '' }, s: 'I study English every day.', i: -1 };
  SH.minha = null;
  $('shFrase').textContent = SH.s.s; $('shFonte').textContent = SH.s.t.title;
  $('shRes').innerHTML = ''; $('shMine').disabled = true; $('shErr').textContent = '';
}
const shOuvir = () => play(SH.s.i >= 0 ? `audio/${SH.s.t.id}/s${SH.s.i}.mp3` : '', SH.s.s);
$('shOuvir').onclick = shOuvir;
$('shNova').onclick = () => { shNova(); shOuvir(); };
$('shMine').onclick = () => SH.minha && new Audio(SH.minha).play();
$('shRec').onclick = async () => {
  const b = $('shRec');
  if (MIC.rec?.state === 'recording') {
    b.classList.remove('rec'); b.textContent = '● Gravar';
    const { blob, wav, seg, mudo } = await parar();
    if (mudo) $('shErr').textContent = SEM_SOM;
    if (SH.minha) URL.revokeObjectURL(SH.minha);
    SH.minha = URL.createObjectURL(blob); $('shMine').disabled = false;
    if (seg < 0.6 || mudo) return;
    $('shRes').innerHTML = `<p class="muted">Doxie está ouvindo…</p>`;
    try {
      const r = await gemini([{ role: 'user', parts: [await audioPart(wav)] }],
        'Transcribe exactly the English words spoken in the audio, including mistakes. Do not correct or complete anything. Empty string if nothing was said.',
        { type: 'OBJECT', properties: { heard: { type: 'STRING' } }, required: ['heard'] });
      const c = compara(SH.s.s, r.heard);
      const pct = Math.round(c.nota * 100);
      $('shRes').innerHTML = `<p class="shpal">${c.palavras.map((w, i) => `<span class="${c.ok[i] ? 'ok' : 'erro'}">${esc(w)}</span>`).join(' ')}</p>
        <p><b>${pct}%</b> · você disse: <i>${esc(r.heard || '(nada)')}</i></p>
        <p class="muted">${pct >= 90 ? 'Perfeito! Tente a próxima.' : pct >= 60 ? 'Quase! Ouça de novo e repita as palavras em vermelho.' : 'Ouça mais uma vez, devagar, e grave de novo.'}</p>`;
      if (pct >= 80) ponto('fala');
    } catch (e) { $('shRes').innerHTML = ''; $('shErr').textContent = 'Não deu para ouvir: ' + e.message; }
    return;
  }
  try { await gravar(); b.classList.add('rec'); b.textContent = '■ Parar'; }
  catch (e) { $('shErr').textContent = micErro(e); }
};

// ---------- Assistente: Doxie flutuante que tira dúvidas em qualquer tela (só com chave salva) ----------
const AJ = { hist: [], ocupado: false };
const TELAS = { vLib: 'Biblioteca', vRead: 'leitura de um texto', vVocab: 'Vocabulário', vLook: 'Aparência', vStart: 'Primeiros passos (lições)',
  vSubs: 'Legendas de vídeos', vGram: 'Gramática', vReview: 'Revisar (cartões de memória)', vFalar: 'Falar (conversa e shadowing)' };
const ajSystem = () => {
  const tela = document.querySelector('.view.on')?.id;
  const lendo = tela === 'vRead' && cur ? `\nThe learner is reading "${cur.t.title}". Current page:\n${cur.pages[cur.p].join('\n').slice(0, 3000)}` : '';
  return `You are Doxie, a friendly dachshund who helps Brazilian learners inside the Doxie English-learning app. Answer in Brazilian Portuguese, short and clear (up to ~120 words unless asked for more), with English examples when useful. You may use **bold** and simple "- " lists.
You help with: English doubts (grammar, meaning, pronunciation tips, translations, how to say something), study tips, and how to use the app.
The app has these tabs: Começar (short lessons), Biblioteca (graded texts A1-C2 with audio; tap a word to translate, save words to review), Gramática (animated lessons), Legendas (PC only: live subtitles for videos), Falar (voice/text conversation with Doxie, "viva voz" hands-free mode, and "Repetir frases" shadowing), Vocabulário, Revisar (spaced repetition), Aparência.
The learner's level is ${st.level}; they are on the screen: ${TELAS[tela] || tela}.${lendo}
If asked something unrelated to learning languages or the app, answer briefly and kindly steer back to English.`;
};
const ajFmt = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+?)\*/g, '<i>$1</i>').replace(/\n/g, '<br>');
console.assert(ajFmt('use **do** com *I, you*') === 'use <b>do</b> com <i>I, you</i>', 'ajFmt');
function ajRender() {
  $('ajLog').innerHTML = (AJ.hist.length ? '' : `<div class="fmsg ai"><img src="${DX('feliz')}" alt=""><div><p>Oi! Sou o Doxie. Pergunte qualquer dúvida de inglês ou sobre o app.</p></div></div>`)
    + AJ.hist.map(m => m.role === 'model'
      ? `<div class="fmsg ai"><img src="${DX('lendo')}" alt=""><div><p>${ajFmt(m.text)}</p></div></div>`
      : `<div class="fmsg eu"><div><p>${esc(m.text)}</p></div></div>`).join('')
    + (AJ.ocupado ? `<div class="fmsg ai"><img src="${DX('procurando')}" alt=""><div><p class="muted">Farejando a resposta…</p></div></div>` : '');
  $('ajLog').scrollTop = 1e9;
}
function ajMostra() { $('ajBtn').hidden = !gKey(); if (!gKey()) $('ajBox').hidden = true; }
$('ajBtn').onclick = () => { $('ajBox').hidden = !$('ajBox').hidden; if (!$('ajBox').hidden) { ajRender(); $('ajIn').focus(); } };
$('ajX').onclick = () => $('ajBox').hidden = true;
$('ajForm').onsubmit = async e => {
  e.preventDefault();
  const q = $('ajIn').value.trim();
  if (!q || AJ.ocupado) return;
  $('ajIn').value = ''; AJ.hist.push({ role: 'user', text: q }); AJ.ocupado = true; ajRender();
  try {
    const r = await gemini(AJ.hist.slice(-16).map(m => ({ role: m.role, parts: [{ text: m.text }] })), ajSystem(),
      { type: 'OBJECT', properties: { answer: { type: 'STRING' } }, required: ['answer'] });
    AJ.hist.push({ role: 'model', text: r.answer });
  } catch (e) {
    AJ.hist.pop(); $('ajIn').value = q;
    AJ.hist.push({ role: 'model', text: 'Não consegui responder agora: ' + e.message });
  }
  AJ.ocupado = false; ajRender();
};
ajMostra();
