const GCATS = { NUM: 'Números', CAL: 'Calendário' }; // categorias temáticas, antes dos níveis
// Aba Gramática: toca as aulas de grammar/<nível>.js como animação narrada (sem vídeo: leve e com texto sempre nítido).
// Cada cena entra no ritmo da fala: os elementos aparecem distribuídos ao longo da narração.
const GRAMMAR = window.GRAMMAR || [];
const gAudio = new Audio();
let gl = null, gi = 0, gOn = false, gTimer = 0, gWait = null, gRaf = 0;

function renderGram() {
  stopGram();
  $('gPlayer').hidden = true; $('gList').hidden = false;
  st.glevel ||= 'A1';
  const mine = GRAMMAR.filter(l => l.level === st.glevel);
  const nextId = mine.find(l => !st.done['g:' + l.id])?.id; // a próxima aula da trilha fica em destaque
  $('gList').innerHTML = `<div class="chips">${[...Object.keys(GCATS), ...LEVELS].map(l => `<button data-gl="${l}" class="${st.glevel === l ? "on" : ""}" style="--lv:var(--lv-${l})">${GCATS[l] || l} <small>${GRAMMAR.filter(x => x.level === l).length}</small></button>`).join('')}</div>` +
    (mine.length ? `<div class="trail" style="--lv:var(--lv-${st.glevel})">${mine.map((l, i) => {
      const done = st.done['g:' + l.id];
      return `<div class="step ${done ? 'done' : ''} ${l.id === nextId ? 'next' : ''}" data-g="${l.id}" tabindex="0" role="button">
        <span class="node">${done ? '✓' : i + 1}</span><span class="txt"><b>${esc(l.title)}</b><small>${esc(l.sub || '')}${l.sub ? ' · ' : ''}~${Math.round(l.steps.length * 13 / 60)} min</small></span></div>`;
    }).join('')}</div>` : '<p class="muted">As aulas deste nível estão sendo preparadas.</p>');
}
$('gList').onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.g) openGram(e.target.dataset.g); };
$('gList').onclick = e => {
  const lv = e.target.closest('[data-gl]'); if (lv) { st.glevel = lv.dataset.gl; save(); return renderGram(); }
  const it = e.target.closest('[data-g]'); if (it) openGram(it.dataset.g);
};

function openGram(id) {
  gl = GRAMMAR.find(l => l.id === id); gi = 0;
  $('gList').hidden = true; $('gPlayer').hidden = false; $('gTexto').hidden = true;
  $('gTitle').textContent = gl.title;
  $('gDots').innerHTML = gl.steps.map((_, i) => `<i data-i="${i}"></i>`).join('');
  runStep(0);
}
function stopGram() {
  gOn = false; gAudio.pause(); gAudio.onended = gAudio.onloadedmetadata = null; gAudio.dataset.tok = 0; // cancela trecho ainda carregando
  clearTimeout(gTimer); cancelAnimationFrame(gRaf); gWait = null;
  speechSynthesis.cancel();
  if ($('gPlay')) $('gPlay').textContent = '▶';
}

// ---------- Quadro animado ----------
// *trecho* = destaque (terminação, auxiliar); o roteiro é nosso, então só escapamos o resto
const mark = s => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>');
console.assert(mark('work*s*') === 'work<b>s</b>', 'mark');
const at = n => `style="--n:${n}"`; // ordem de entrada; o tempo real sai da duração da fala
const glued = (w, c) => c === 'x' || /^[.,!?]$/.test(w); // terminação e pontuação grudam na palavra anterior
const sentHTML = (s, d = 0) => `${s.emoji ? `<div class="gemoji gp" ${at(d)}>${s.emoji}</div>` : ''}
  <div class="gsent">${s.words.map(([w, c], i) => (i && !glued(w, c) ? ' ' : '') + `<span class="gw gp ${c || ''}" ${at(d + i + 1)}>${esc(w)}</span>`).join('')}</div>
  ${s.tr ? `<div class="gtr gp" ${at(d + s.words.length + 2)}>${esc(s.tr)}</div>` : ''}`;
const tag = (t, n = 0) => t ? `<div class="gtag gp" ${at(n)}>${esc(t)}</div>` : '';

function board(b) {
  if (b.k === 'title') return `<div class="gemoji big gp">${b.emoji || ''}</div><h2 class="gbig gp" ${at(1)}>${esc(b.big)}</h2>${b.sub ? `<p class="gsub gp" ${at(3)}>${esc(b.sub)}</p>` : ''}`;
  if (b.k === 'sent') return tag(b.tag) + sentHTML(b);
  if (b.k === 'line' && b.mode) return (b.emoji ? `<div class="gemoji gp">${b.emoji}</div>` : '') + `<div class="gline ${b.mode}">
      <span class="gaxis"></span>${b.mode === 'habit' ? [0, 1, 2, 3, 4].map(i => `<i class="gp" ${at(i * 2 + 1)}></i>`).join('') : `<i class="now gp" ${at(4)}></i>`}
      <small class="l">passado</small><small class="r">futuro</small></div><div class="gtr gbadge gp" ${at(11)}>${esc(b.label)}</div>`;
  if (b.k === 'line') return (b.emoji ? `<div class="gemoji gp">${b.emoji}</div>` : '') + `<div class="gline">
      <span class="gaxis"></span><span class="gnowtick">agora</span>
      ${b.span ? `<b class="gspan gp" style="--n:2;left:${b.span[0] * 100}%;width:${(b.span[1] - b.span[0]) * 100}%"></b>` : ''}
      ${(b.points || []).map((p, i) => `<i class="gp ${p.now ? 'now' : ''}" style="--n:${i * 3 + 1};left:calc(${p.at * 100}% - 10px)"><em>${esc(p.label || '')}</em></i>`).join('')}
      <small class="l">passado</small><small class="r">futuro</small></div>${b.label ? `<div class="gtr gbadge gp" ${at(11)}>${esc(b.label)}</div>` : ''}`;
  if (b.k === 'rule') return tag(b.tag) + `<div class="grule">${b.rows.map((r, i) =>
      `<div class="grow gp" ${at(i * 3 + 1)}><span class="s">${esc(r[0])}</span><span class="v">${mark(r[1])}</span></div>`).join('')}</div>`;
  if (b.k === 'map') return `<div class="gmaphead"><span>🇧🇷</span><span>🇺🇸</span></div><div class="grule">${b.rows.map((r, i) =>
      `<div class="grow map"><span class="gp" ${at(i * 4)}>${mark(r[0])}</span><i class="gp" ${at(i * 4 + 2)}>→</i><span class="gp en" ${at(i * 4 + 3)}>${mark(r[1])}</span></div>`).join('')}</div>`;
  if (b.k === 'list') return tag(b.tag) + `<div class="glist">${b.items.map((t, i) => `<div class="gp" ${at(i * 5 + 2)}><b>${i + 1}</b>${esc(t)}</div>`).join('')}</div>`;
  if (b.k === 'pair') return `<div class="gpair">${b.items.map((s, i) => `<div>${tag(s.tag, i * 9)}${sentHTML(s, i * 9)}</div>`).join('')}</div>`;
  if (b.k === 'clues') return `<div class="gpair">${b.cols.map((c, i) => `<div>${tag(c.tag, i * 7)}<div class="gchips">${c.words.map((w, j) =>
      `<span class="gp" ${at(i * 7 + j + 1)}>${esc(w)}</span>`).join('')}</div></div>`).join('')}</div>`;
  if (b.k === 'quiz') return `<div class="gemoji gp">${b.emoji || '❓'}</div><div class="gsent gp" ${at(1)}>${esc(b.q).replace('___', '<span class="gblank">___</span>')}</div>
      <div class="gopts">${b.opts.map((o, i) => `<button class="gp" data-o="${i}" ${at(i + 3)}>${esc(o)}</button>`).join('')}</div>`;
  return '';
}

// ---------- Legenda palavra por palavra ----------
// {trecho} = inglês (estilo próprio). O início de cada palavra vem de <clip>.json (marcas do TTS);
// sem ele, estima pelo tamanho das palavras.
const capWords = text => { let en = false; return text.split(/\s+/).map(w => {
  const open = en || w.startsWith('{'); en = open && !w.includes('}');
  return { w: w.replace(/[{}]/g, ''), en: open };
}); };
console.assert(capWords('Eu: {I am}. Ok').map(x => +x.en).join() === '0,1,1,0', 'capWords');
const plain = t => t.replace(/[{}]/g, '');
function caption(text, lang, times) {
  const ws = capWords(text);
  $('gCap').className = 'gcap ' + lang;
  $('gCap').innerHTML = ws.map(x => `<span class="${x.en ? 'en' : ''}">${esc(x.w)}</span>`).join(' ');
  const spans = [...$('gCap').children];
  let start = times;
  if (!start) { // estimativa proporcional ao tamanho, na escala 0..1
    let a = 0; const tot = ws.reduce((s, x) => s + x.w.length + 1, 0);
    start = ws.map(x => (a += x.w.length + 1, (a - x.w.length - 1) / tot));
  }
  cancelAnimationFrame(gRaf);
  const tick = () => {
    const t = times ? gAudio.currentTime : gAudio.duration ? gAudio.currentTime / gAudio.duration : 0;
    let cur = -1; start.forEach((s, i) => { if (s <= t + 0.05) cur = i; });
    spans.forEach((s, i) => { s.classList.toggle('past', i < cur); s.classList.toggle('cur', i === cur); });
    if (!gAudio.paused) gRaf = requestAnimationFrame(tick);
  };
  gAudio.onplaying = tick;
}

// Toca um trecho; onmeta(duração) avisa quanto a fala dura; sem MP3 usa a voz do sistema
async function clip(src, text, lang, then, onmeta) {
  const token = gAudio.dataset.tok = Math.random();
  const times = await fetch(src.replace(/\.mp3$/, '.json')).then(r => r.ok ? r.json() : null).catch(() => null);
  if (gAudio.dataset.tok != token) return; // outro trecho pediu a vez enquanto carregava
  caption(text, lang, times);
  gAudio.onended = () => gOn ? then() : (gWait = then);
  gAudio.onloadedmetadata = onmeta ? () => onmeta(gAudio.duration) : null;
  // só quando o MP3 não carrega; play() também rejeita quando outro áudio pede a vez, e aí não é falha
  gAudio.onerror = () => {
    onmeta?.(text.length / 14);
    const u = new SpeechSynthesisUtterance(plain(text));
    u.lang = lang === 'en' ? 'en-US' : 'pt-BR';
    u.onend = gAudio.onended;
    speechSynthesis.speak(u);
  };
  gAudio.src = src;
  gAudio.play().catch(() => {});
}
const dir = () => `audio/g/${gl.id}/`;
const later = fn => { gTimer = setTimeout(() => gOn ? fn() : (gWait = fn), 650); };

// Bipe de acerto/erro, sem arquivo
let ac;
function beep(ok) {
  ac ||= new AudioContext();
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = ok ? 'sine' : 'triangle';
  o.frequency.setValueAtTime(ok ? 660 : 300, t);
  o.frequency.exponentialRampToValueAtTime(ok ? 1320 : 180, t + 0.18);
  g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.35);
}

function runStep(i) {
  clearTimeout(gTimer); gAudio.pause(); speechSynthesis.cancel(); gWait = null;
  gOn = true; gi = i; const s = gl.steps[i];
  const html = `<div class="gscene">${board(s.show)}</div>`;
  const last = Math.max(1, ...[...html.matchAll(/--n:(\d+)/g)].map(m => +m[1]));
  $('gBoard').innerHTML = ''; $('gBoard').classList.remove('paused');
  // o último elemento entra a ~75% da fala; limites para não ficar lento nem atropelado
  const paint = dur => {
    $('gBoard').style.setProperty('--gs', Math.min(1.2, Math.max(0.12, dur * 0.75 / last)).toFixed(2) + 's');
    $('gBoard').innerHTML = html;
    if (s.show.k === 'quiz') bindQuiz(s);
  };
  [...$('gDots').children].forEach((d, j) => d.className = j < i ? 'done' : j === i ? 'on' : '');
  $('gPlay').textContent = '❚❚';
  const after = s.show.k === 'quiz' ? () => {} : () => s.en ? speakEn(s, next) : later(next); // quiz espera a resposta
  clip(dir() + 's' + i + '.mp3', s.say, 'pt', after, paint);
}
function speakEn(s, then) {
  document.querySelectorAll('#gBoard .gsent').forEach(x => x.classList.add('speaking'));
  clip(dir() + 'e' + gi + '.mp3', s.en, 'en', () => later(then));
}
function next() {
  if (gi + 1 < gl.steps.length) return runStep(gi + 1);
  st.done['g:' + gl.id] = Date.now(); save();
  gOn = false; $('gPlay').textContent = '↺';
  window.regraFeita?.(gl.id); // entra na repetição espaçada das regras
  window.gramExemplos?.(gl.id); // a regra usada no texto do dia
  window.guiaFeito?.('gram', gl.id); // estudo guiado: entrega a próxima matéria
}
function bindQuiz(s) {
  $('gBoard').querySelector('.gopts').onclick = e => {
    const b = e.target.closest('[data-o]'); if (!b || b.parentNode.dataset.done) return;
    b.parentNode.dataset.done = 1;
    const ok = +b.dataset.o === s.show.ok;
    beep(ok);
    b.classList.add(ok ? 'ok' : 'no');
    b.parentNode.children[s.show.ok].classList.add('ok');
    $('gBoard').querySelector('.gblank').textContent = s.show.opts[s.show.ok];
    clearTimeout(gTimer); gOn = true; $('gPlay').textContent = '❚❚';
    clip(`audio/g/${ok ? 'ok' : 'no'}.mp3`, ok ? 'Isso! Mandou bem!' : 'Quase! Olha só.', 'pt',
      () => clip(dir() + 'w' + gi + '.mp3', s.why, 'pt', () => speakEn(s, next)));
  };
}

$('gPlay').onclick = () => {
  if (!gl) return;
  if ($('gPlay').textContent === '↺') return runStep(0);
  if (gOn) { gOn = false; gAudio.pause(); speechSynthesis.pause(); $('gBoard').classList.add('paused'); $('gPlay').textContent = '▶'; return; }
  gOn = true; $('gPlay').textContent = '❚❚'; $('gBoard').classList.remove('paused');
  if (gWait) { const f = gWait; gWait = null; return f(); }
  if (gAudio.src && !gAudio.ended && gAudio.currentTime > 0) return gAudio.play();
  if (speechSynthesis.paused) return speechSynthesis.resume();
  runStep(gi);
};
$('gPrev').onclick = () => gl && runStep(Math.max(0, gi - 1));
$('gNext').onclick = () => gl && gi + 1 < gl.steps.length && runStep(gi + 1);
$('gAgain').onclick = () => gl && runStep(gi);
$('gDots').onclick = e => { const d = e.target.closest('[data-i]'); if (d) runStep(+d.dataset.i); };
$('gBack').onclick = renderGram;
