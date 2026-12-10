// Assistir no app (versão de PC): vídeo do computador ou link do YouTube, com a legenda transcrita adiantada.
// A frase aparece no segundo exato do vídeo; voltar o vídeo só mostra de novo a legenda que já estava pronta.
const VD = { segs: [], kind: null, name: '', yt: null, cur: -1, last: 0, trOn: localStorage.getItem('lgFrasePT') === '1', tr: new Map() };
// modo convertido: o vídeo começa no segundo VD.off, então o tempo real é VD.off + o tempo do player
const vdTime = () => VD.kind === 'yt' ? (VD.yt?.getCurrentTime?.() || 0) : (VD.trans ? VD.off : 0) + $('vdVideo').currentTime;
const vdPause = () => VD.kind === 'yt' ? VD.yt?.pauseVideo?.() : $('vdVideo').pause();
const vdSeek = async t => {
  if (VD.kind === 'yt') VD.yt?.seekTo(t, true);
  else if (VD.trans) {
    const pedido = VD.pulo = t;
    // começa no quadro-chave anterior, para som e imagem saírem juntos (o tempo real continua certo via VD.off)
    const k = await window.desktop.video.keyframe(decodeURIComponent(VD.base.split('/').pop()), t).catch(() => t);
    if (VD.pulo !== pedido) return; // a pessoa já pulou de novo
    const v = $('vdVideo');
    VD.off = k; v.src = `${VD.base}?s=${k.toFixed(3)}`; v.play().catch(() => {});
  }
  else $('vdVideo').currentTime = t;
  window.desktop.video.seek(VD.kind !== 'yt' && VD.trans ? VD.off : t); // a legenda começa de onde a imagem realmente recomeçou
};
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const ytId = u => (/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/.exec(u) || [])[1];

if (window.desktop?.video) {
  $('vdBox').hidden = false;
  desktop.video.on((type, data) => {
    if (type === 'seg') vdAdd(data);
    if (type === 'pronto') { vdStatus('Legenda do vídeo inteiro pronta.'); $('vdProg').textContent = 'Legenda preparada: 100% do vídeo.'; }
    if (type === 'progresso') {
      const pct = data.dur ? Math.min(100, Math.round(data.pronto / data.dur * 100)) : null;
      $('vdProg').textContent = pct != null ? `Legenda preparada: ${pct}% do vídeo (pronta até ${clock(data.ate)})` : `Legenda pronta até ${clock(data.ate)}`;
    }
    if (type === 'erro') vdStatus(data);
  });
}
function vdStatus(t) { $('vdStatus').textContent = t; }

async function vdOpen(src, name) {
  VD.segs = []; VD.cur = -1; VD.name = name; VD.tr.clear();
  $('vdList').innerHTML = ''; $('vdSub').innerHTML = ''; $('vdStage').hidden = false; $('vdProg').textContent = '';
  vdStatus('Preparando a legenda… (a primeira frase fica pronta em poucos segundos)');
  const r = await desktop.video.open(src);
  if (r.erro) return vdStatus(r.erro);
  r.segs.forEach(vdAdd);
  if (r.segs.length) vdStatus('Este vídeo já tinha legenda guardada; o resto vai sendo preparado enquanto você assiste.');
}

// Toca arquivo do PC ou link direto (o "copiar link do stream" do Stremio, por exemplo).
// O app lê o formato antes: se o player embutido não toca (som AC3/DTS, por exemplo), converte na hora.
async function vdPlay(src, name) {
  if (LG.on) turnOff(); // a legenda de qualquer janela por cima do player do app duplicaria a legenda
  $('vdHelp').hidden = true; vdStopYT(); VD.kind = 'file';
  const v = $('vdVideo'); v.pause(); v.removeAttribute('src');
  $('vdStage').hidden = false; vdStatus('Abrindo o vídeo…');
  const r = await desktop.video.prepare(src);
  if (r.erro) return vdStatus(r.erro);
  VD.trans = r.mode === 'trans'; VD.base = r.url; VD.dur = r.dur; VD.off = 0;
  v.hidden = false; $('vdBar').hidden = false; // mesma barra para todo vídeo do PC/link (o YouTube usa a dele)
  $('vdRange').max = Math.floor(r.dur || 0);
  v.src = VD.trans ? `${r.url}?s=0` : r.url;
  v.play().catch(() => {});
  await vdOpen({ ...src, dur: r.dur, audio: r.audio }, name);
  if (VD.trans) vdStatus(`Esse filme vem num formato (${r.info}) que o player não toca direto; o app está convertendo na hora.`);
}
$('vdFile').onclick = async () => {
  const f = await desktop.video.pick(); if (!f) return;
  vdPlay({ file: f.file }, f.name);
};
const vdDirect = (url, name) => vdPlay({ url, direct: true }, name);
$('vdStremio').onclick = async () => {
  vdStatus('Procurando o filme no Stremio…'); $('vdHelp').hidden = true;
  const r = await desktop.video.stremio().catch(e => ({ erro: 'Não consegui falar com o Stremio: ' + e.message }));
  if (r.direto) { vdStatus(''); $('vdHelp').hidden = false; return $('vdLink').focus(); }
  if (r.erro) return vdStatus(r.erro);
  vdDirect(r.url, r.name);
  vdStatus('Abri aqui o filme do Stremio. Pode pausar o player do Stremio para não tocar dois ao mesmo tempo.');
};
$('vdLinkF').onsubmit = e => {
  e.preventDefault();
  const url = $('vdLink').value.trim(), id = ytId(url);
  if (!id && /^https?:\/\//i.test(url)) return vdDirect(url, decodeURIComponent(url.split(/[?#]/)[0].split('/').pop()) || 'vídeo');
  if (!id) return vdStatus('Cole um link do YouTube ou um link direto de vídeo (começa com http).');
  const v = $('vdVideo'); v.pause(); v.removeAttribute('src'); v.hidden = true;
  if (LG.on) turnOff();
  VD.kind = 'yt'; vdYT(id); $('vdBar').hidden = true;
  vdOpen({ url: 'https://www.youtube.com/watch?v=' + id }, 'YouTube ' + id);
};

// Player do YouTube dentro do app (a API oficial diz em que segundo o vídeo está)
function vdYT(id) {
  const make = () => {
    vdStopYT();
    $('vdYTBox').innerHTML = '<div id="vdYT"></div>';
    VD.yt = new YT.Player('vdYT', { videoId: id, width: '100%', height: '100%',
      playerVars: { fs: 0, rel: 0, iv_load_policy: 3, cc_load_policy: 0, playsinline: 1, origin: location.origin } });
  };
  if (window.YT?.Player) return make();
  window.onYouTubeIframeAPIReady = make;
  if (!document.getElementById('ytApi')) document.head.append(Object.assign(document.createElement('script'), { id: 'ytApi', src: 'https://www.youtube.com/iframe_api' }));
}
function vdStopYT() { VD.yt?.destroy?.(); VD.yt = null; $('vdYTBox').innerHTML = ''; }

// Lista do vídeo inteiro, em ordem de tempo (frases chegam fora de ordem quando a pessoa pula no vídeo)
function vdAdd(seg) {
  let i = VD.segs.findIndex(x => x.s > seg.s); if (i < 0) i = VD.segs.length;
  if (VD.segs.some(x => Math.abs(x.s - seg.s) < 0.05)) return;
  VD.segs.splice(i, 0, seg);
  const src = `Vídeo · ${VD.name} ${clock(seg.s)}`;
  const row = document.createElement('div'); row.className = 'lgl'; row.dataset.t = seg.s;
  row.innerHTML = `<small><button data-a="seek" class="vdt" title="Ir para este ponto">${clock(seg.s)}</button></small><span class="s" data-src="${esc(src)}">${wordsHtml(seg.text)}</span>
    <div class="lgact"><button data-a="say" aria-label="Ouvir a frase">🔊</button><button data-a="tr">Traduzir</button><button data-a="save">Salvar frase</button></div><div class="lgtr" hidden></div>`;
  $('vdList').insertBefore(row, $('vdList').children[i] || null);
  paintWords();
  VD.cur = -2; // redesenha a legenda da tela se a frase nova for a de agora
}

// Legenda na tela: a cada quadro olha o segundo do vídeo e mostra a frase daquele momento
function vdTick() {
  requestAnimationFrame(vdTick);
  if ($('vdStage').hidden || document.hidden) return;
  const t = vdTime();
  if (Math.abs(t - VD.last) > 1.5) desktop.video.seek(t); // pulou no vídeo (YouTube não avisa): prepara a partir dali
  VD.last = t;
  // "Carregando o vídeo… X%": quanto já chegou dos ~4 s que o player precisa para andar sem travar
  if (VD.kind === 'file' && VD.loading) {
    const v = $('vdVideo'), b = v.buffered; let ahead = 0;
    for (let i = 0; i < b.length; i++) if (b.start(i) <= v.currentTime + 0.3 && b.end(i) > v.currentTime) ahead = b.end(i) - v.currentTime;
    const pct = Math.min(99, Math.round(ahead / 4 * 100));
    $('vdLoadPct').textContent = pct + '%'; $('vdLoadBar').style.width = pct + '%';
  }
  if (VD.kind === 'file' && !VD.dragging) { $('vdRange').value = Math.floor(t); $('vdClock').textContent = `${clock(t)} / ${clock(VD.dur)}`; }
  let lo = 0, hi = VD.segs.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (VD.segs[m].s <= t + 0.05) { k = m; lo = m + 1; } else hi = m - 1; }
  const seg = VD.segs[k], show = seg && t <= seg.e + 0.8 ? k : -1; // fica mais um pouquinho depois da fala, para dar tempo de ler
  if (show === VD.cur || VD.mira) return; // mouse em cima da legenda: ela não troca embaixo do clique
  VD.cur = show;
  const s = VD.segs[show];
  $('vdSub').innerHTML = s ? `<span class="s" data-src="${esc(`Vídeo · ${VD.name} ${clock(s.s)}`)}">${wordsHtml(s.text)}</span>${VD.trOn ? '<div class="vdtr"></div>' : ''}` : '';
  paintWords();
  if (s && VD.trOn) vdTr(s);
  document.querySelector('#vdList .lgl.cur')?.classList.remove('cur');
  if (s) $('vdList').querySelector(`.lgl[data-t="${s.s}"]`)?.classList.add('cur');
  if (!s && (!seg || t > VD.segs[VD.segs.length - 1].e + 3) && t > 1) vdStatus('Preparando a legenda deste trecho…');
  else if (s) vdStatus('');
}
requestAnimationFrame(vdTick);

async function vdTr(s) {
  if (!VD.tr.has(s.s)) VD.tr.set(s.s, translate(s.text));
  const tr = await VD.tr.get(s.s);
  if (VD.segs[VD.cur] === s) $('vdSub').querySelector('.vdtr').textContent = tr;
}

// Clicar numa palavra da legenda pausa o vídeo (a tradução abre pelo mesmo balão da Biblioteca)
// pausa já no apertar do botão: se esperasse o clique, a frase podia trocar no meio e o clique caía no vazio
$('vdSub').addEventListener('mousedown', e => { if (e.target.classList.contains('w')) vdPause(); });
$('vdSub').addEventListener('mouseenter', () => { VD.mira = true; });
$('vdSub').addEventListener('mouseleave', () => { VD.mira = false; });
$('vdList').addEventListener('click', e => {
  const b = e.target.closest('[data-a="seek"]'); if (!b) return;
  vdSeek(+b.closest('.lgl').dataset.t);
});
$('vdPT').onclick = () => {
  VD.trOn = !VD.trOn; localStorage.setItem('lgFrasePT', VD.trOn ? '1' : '0');
  $('vdPT').classList.toggle('on', VD.trOn); VD.cur = -2;
};
$('vdPT').classList.toggle('on', VD.trOn);
const vdTela = () => document.fullscreenElement ? document.exitFullscreen() : $('vdStage').requestFullscreen();
// blur: com o foco no botão, o espaço "apertaria" ele de novo e sairia da tela cheia em vez de pausar
$('vdFull').onclick = e => { e.currentTarget.blur(); vdTela(); };
$('vdVideo').addEventListener('dblclick', vdTela);
// Tela cheia: barra e cursor somem depois de 2,5 s parado e voltam ao mexer o mouse
let vdOcio;
const vdAcorda = () => { $('vdStage').classList.remove('ocioso'); clearTimeout(vdOcio); if (document.fullscreenElement) vdOcio = setTimeout(() => !$('vdVideo').paused && $('vdStage').classList.add('ocioso'), 2500); };
$('vdStage').addEventListener('mousemove', vdAcorda);
$('vdVideo').addEventListener('pause', vdAcorda);
$('vdVideo').addEventListener('seeking', () => { if (!VD.trans) desktop.video.seek($('vdVideo').currentTime); });
// Enquanto carrega: o Doxie fareja, a frase muda a cada 3 s e aparece uma palavra do vocabulário para revisar
const ESPERA = ['O Doxie está farejando o vídeo…', 'Desenrolando o filme…', 'Preparando as legendas…', 'Quase lá, segura a pipoca…', 'Cavando os últimos pedaços…'];
let esperaT;
function vdEspera(on) {
  clearInterval(esperaT); $('vdLoad').hidden = !on;
  if (!on) return;
  let i = 0;
  const troca = () => {
    $('vdLoadMsg').textContent = ESPERA[i++ % ESPERA.length];
    const c = st.cards.length ? st.cards[Math.floor(Math.random() * st.cards.length)] : null;
    $('vdLoadWord').textContent = c && c.meaning ? `Enquanto isso: ${c.term} = ${c.meaning}` : '';
  };
  troca(); esperaT = setInterval(troca, 3000);
}
for (const ev of ['loadstart', 'waiting', 'seeking']) $('vdVideo').addEventListener(ev, () => { if (!$('vdVideo').getAttribute('src')) return; VD.loading = true; vdEspera(true); });
for (const ev of ['playing', 'pause', 'error', 'emptied']) $('vdVideo').addEventListener(ev, () => { VD.loading = false; vdEspera(false); });
$('vdVideo').addEventListener('error', () => { if (VD.kind === 'file' && $('vdVideo').getAttribute('src')) vdStatus('O player não conseguiu tocar esse vídeo. Se for link do Stremio, copie de novo (ele expira) e cole aqui.'); });
// Barra própria do modo convertido (o player não sabe a duração de um vídeo que está sendo convertido)
$('vdPlayBtn').onclick = () => { const v = $('vdVideo'); v.paused ? v.play() : v.pause(); };
$('vdVideo').addEventListener('click', () => $('vdPlayBtn').click());
$('vdVideo').addEventListener('play', () => { $('vdPlayBtn').textContent = '⏸'; });
$('vdVideo').addEventListener('pause', () => { $('vdPlayBtn').textContent = '▶'; });
$('vdRange').addEventListener('input', () => { VD.dragging = true; $('vdClock').textContent = `${clock(+$('vdRange').value)} / ${clock(VD.dur)}`; });
$('vdRange').addEventListener('change', () => { VD.dragging = false; vdSeek(+$('vdRange').value); });
$('vdBack').onclick = () => vdSeek(Math.max(0, vdTime() - 10));
$('vdFwd').onclick = () => vdSeek(Math.min(VD.dur || Infinity, vdTime() + 10));
// Teclado na tela Legendas: espaço pausa, setas voltam/avançam 5 s (menos quando está digitando um link)
document.addEventListener('keydown', e => {
  if ($('vdStage').hidden || ($('vSubs').offsetParent === null && !document.fullscreenElement)) return; // só na tela Legendas
  if (e.target.matches?.('input:not([type=range]), textarea')) return; // só não rouba as teclas de quem está digitando
  if (/^[ fF]$|^Arrow(Left|Right|Up|Down)$/.test(e.key)) { e.target.blur?.(); vdAcorda(); }
  if (e.key === 'f' || e.key === 'F') vdTela();
  if (VD.kind !== 'yt' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const v = $('vdVideo'); v.volume = Math.min(1, Math.max(0, v.volume + (e.key === 'ArrowUp' ? 0.1 : -0.1))); }
  if (e.key === ' ') { e.preventDefault(); if (VD.kind === 'yt') VD.yt?.getPlayerState?.() === 1 ? VD.yt.pauseVideo() : VD.yt?.playVideo?.(); else { const v = $('vdVideo'); v.paused ? v.play() : v.pause(); } }
  if (e.key === 'ArrowLeft') { e.preventDefault(); vdSeek(Math.max(0, vdTime() - 5)); }
  if (e.key === 'ArrowRight') { e.preventDefault(); vdSeek(vdTime() + 5); }
});
// Em tela cheia só o palco aparece: o balão de tradução vai junto para dentro dele
document.addEventListener('fullscreenchange', () => { (document.fullscreenElement ? $('vdStage') : document.body).append($('pop')); vdAcorda(); });
