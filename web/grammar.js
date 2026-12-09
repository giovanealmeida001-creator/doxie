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
        <span class="node">${done ? '✓' : i + 1}</span><span class="txt"><b>${esc(l.title)}</b><small>${esc(l.sub || '')}${l.sub ? ' · ' : ''}~${Math.round(l.steps.length * 13 / 60)} min</small></span>${MAPAS[l.id] ? `<button class="gmapa" data-mapa="${l.id}" title="Resumo em mapa mental" aria-label="Resumo de ${esc(l.title)}">🧠</button>` : ''}</div>`;
    }).join('')}</div>` : '<p class="muted">As aulas deste nível estão sendo preparadas.</p>');
}
$('gList').onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.g) openGram(e.target.dataset.g); };
$('gList').onclick = e => {
  const lv = e.target.closest('[data-gl]'); if (lv) { st.glevel = lv.dataset.gl; save(); return renderGram(); }
  const mp = e.target.closest('[data-mapa]'); if (mp) return abreMapa(mp.dataset.mapa);
  const it = e.target.closest('[data-g]'); if (it) openGram(it.dataset.g);
};
// Resumo da aula em mapa mental: o tema no centro, as regras em galhos e o erro mais comum embaixo
function abreMapa(id) {
  const l = GRAMMAR.find(x => x.id === id), m = MAPAS[id]; if (!l || !m) return;
  if (gOn) $('gPlay').click(); // pausa a aula enquanto a pessoa lê o resumo
  const volta = document.activeElement, el = document.createElement('div');
  el.className = 'gmapa-fundo';
  el.innerHTML = `<div class="gmapa-box" role="dialog" aria-modal="true" aria-labelledby="gMapaT" style="--lv:var(--lv-${l.level})">
    <button class="gmapa-x" aria-label="Fechar o resumo">✕</button><h2 id="gMapaT">🧠 Resumo</h2><p class="muted">Para relembrar rápido, sem rever a aula inteira.</p>
    <div class="mm"><div class="mm-centro"><span aria-hidden="true">${m.e}</span>${esc(l.title)}</div>
    ${m.r.map(([t, p, ex]) => `<div class="mm-galho"><b>${esc(t)}</b>${p ? `<p>${esc(p)}</p>` : ''}<div class="mm-ex">${ex.map(x => `<span lang="en">${esc(x)}</span>`).join('')}</div></div>`).join('')}
    <div class="mm-cuidado"><b>⚠️ Cuidado:</b> ${esc(m.cuidado)}</div></div></div>`;
  const fecha = () => { el.remove(); volta?.focus?.(); };
  el.onclick = e => { if (e.target === el || e.target.closest('.gmapa-x')) fecha(); };
  el.onkeydown = e => { if (e.key === 'Escape') fecha(); };
  document.body.append(el); el.querySelector('.gmapa-x').focus();
}
$('gMapaBtn').onclick = () => gl && abreMapa(gl.id);

function openGram(id) {
  gl = GRAMMAR.find(l => l.id === id); gi = 0;
  $('gList').hidden = true; $('gPlayer').hidden = false; $('gTexto').hidden = true;
  $('gTitle').textContent = gl.title; $('gMapaBtn').hidden = !MAPAS[gl.id];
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
// função da palavra na frase, escrita embaixo dela (quem faz, ação, quando); 'a' (artigo ou auxiliar) só ganha cor
const PAPEL = { s: 'quem', v: 'ação', t: 'quando' };
const sentHTML = (s, d = 0) => `${s.emoji ? `<div class="gemoji gp" ${at(d)}>${s.emoji}</div>` : ''}
  <div class="gsent">${s.words.map(([w, c], i) => (i && !glued(w, c) ? ' ' : '') + `<span class="gw gp ${c || ''}" data-i="${i}" ${PAPEL[c] ? `data-r="${PAPEL[c]}"` : ''} ${at(d + i + 1)}>${esc(w)}</span>`).join('')}</div>
  ${s.tr ? `<div class="gtr gp" ${at(d + s.words.length + 2)}>${esc(s.tr)}</div>` : ''}`;
const tag = (t, n = 0) => t ? `<div class="gtag gp" ${at(n)}>${esc(t)}</div>` : '';

function board(b) {
  if (b.k === 'title') return `<div class="gemoji big gp">${b.emoji || ''}</div><h2 class="gbig">${b.big.split(' ').map((w, i) => `<span class="gp gslam" ${at(1 + i)}>${esc(w)}</span>`).join(' ')}</h2>${b.sub ? `<p class="gsub gp" ${at(3)}>${esc(b.sub)}</p>` : ''}`;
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
      `<div class="grow"><span class="s gp" ${at(i * 3 + 1)}>${esc(r[0])}</span><i class="garrow gp" ${at(i * 3 + 2)} aria-hidden="true"></i><span class="v gp" ${at(i * 3 + 3)}>${mark(r[1])}</span></div>`).join('')}</div>`;
  if (b.k === 'map') return `<div class="gmaphead"><span>🇧🇷</span><span>🇺🇸</span></div><div class="grule">${b.rows.map((r, i) =>
      `<div class="grow map"><span class="gp" ${at(i * 4)}>${mark(r[0])}</span><i class="gp" ${at(i * 4 + 2)}>→</i><span class="gp en" ${at(i * 4 + 3)}>${mark(r[1])}</span></div>`).join('')}</div>`;
  if (b.k === 'list') return tag(b.tag) + `<div class="glist">${b.items.map((t, i) => `<div class="gp" ${at(i * 5 + 2)}><b>${i + 1}</b>${esc(t)}</div>`).join('')}</div>`;
  if (b.k === 'pair') return `<div class="gpair" data-d2="${9 + (b.items[1]?.words.length || 0) + 1}">${b.items.map((s, i) => `<div>${tag(s.tag, i * 9)}${sentHTML(s, i * 9)}</div>`).join('')}</div>`;
  if (b.k === 'clues') return `<div class="gpair">${b.cols.map((c, i) => `<div>${tag(c.tag, i * 7)}<div class="gchips">${c.words.map((w, j) =>
      `<span class="gp" ${at(i * 7 + j + 1)}>${esc(w)}</span>`).join('')}</div></div>`).join('')}</div>`;
  if (b.k === 'quiz') return `<div class="gemoji gp">${b.emoji || '❓'}</div><div class="gsent gp" ${at(1)}>${esc(b.q).replace('___', '<span class="gblank">___</span>')}</div>
      <div class="gopts">${b.opts.map((o, i) => `<button class="gp" data-o="${i}" ${at(i + 3)}>${esc(o)}</button>`).join('')}</div>`;
  return '';
}

// ---------- Setas entre as duas frases de uma comparação ----------
// As palavras que ficam no mesmo lugar não ganham seta; as que mudam de posição ganham uma seta curva (o "pulo do sapo"),
// as trocadas (a → the, . → ?) uma seta tracejada, as novas brilham e as que saem são riscadas.
function ligacoes(a, b) {
  const A = a.map(([w]) => w.toLowerCase()), B = b.map(([w]) => w.toLowerCase()), n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1], A[i] === B[j] ? dp[i + 1][j + 1] + 1 + (a[i][1] === 's' ? 0.1 : 0) : 0);
  const fica = []; for (let i = 0, j = 0; i < n && j < m;) {
    if (A[i] === B[j] && dp[i][j] === dp[i + 1][j + 1] + 1 + (a[i][1] === 's' ? 0.1 : 0)) fica.push([i++, j++]);
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  const sa = A.map((_, i) => !fica.some(p => p[0] === i)), sb = B.map((_, j) => !fica.some(p => p[1] === j)), mov = [], troca = [];
  B.forEach((w, j) => { const i = sb[j] && A.findIndex((x, k) => sa[k] && x === w); if (i >= 0 && sb[j]) { mov.push([i, j]); sa[i] = sb[j] = false; } });
  // trocas: a palavra que sai e a que entra no mesmo "buraco" entre as que ficaram
  const buraco = (lista, k, lado) => fica.filter(p => p[lado] < k).length;
  B.forEach((_, j) => { if (!sb[j]) return; const i = A.findIndex((_, k) => sa[k] && buraco(fica, k, 0) === buraco(fica, j, 1)); if (i >= 0) { troca.push([i, j]); sa[i] = sb[j] = false; } });
  return { fica, mov, troca, novo: B.map((_, j) => j).filter(j => sb[j]), sai: A.map((_, i) => i).filter(i => sa[i]) };
}
{ const l = ligacoes([['You', 's'], ['are', 'a'], ['happy'], ['.']], [['Are', 'a'], ['you', 's'], ['happy'], ['?']]);
  console.assert(l.mov.length === 1 && l.mov[0].join() === '1,0' && l.troca[0].join() === '3,3', 'setas: sapo');
  const t = ligacoes([['a', 'a'], ['dog']], [['the', 'a'], ['dog']]); console.assert(t.troca[0].join() === '0,0' && !t.mov.length, 'setas: troca'); }
function setas(box, items) {
  if (!box || items.length !== 2) return;
  const l = ligacoes(items[0].words, items[1].words); if (!l.mov.length && !l.troca.length) return; // frases sem relação
  const [s1, s2] = box.querySelectorAll('.gsent'), w1 = s1.querySelectorAll('.gw'), w2 = s2.querySelectorAll('.gw');
  const pos = el => { let x = 0, y = 0; for (let e = el; e && e !== box; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x: x + el.offsetWidth / 2, y, h: el.offsetHeight }; };
  const d = box.dataset.d2, svg = (i, j, cls) => { const p = pos(w1[i]), q = pos(w2[j]), y1 = p.y + p.h + 4, y2 = q.y - 4, h = (y2 - y1) / 2;
    const dd = `M${p.x} ${y1} C${p.x} ${y1 + h} ${q.x} ${y2 - h} ${q.x} ${y2}`; // a ponta da seta aparece quando o traço chega
    return `<path class="${cls}" pathLength="1" d="${dd}" style="--n:${d}"/><path class="ponta ${cls}" d="${dd}" style="--n:${d}" marker-end="url(#gpta)"/>`; };
  box.insertAdjacentHTML('beforeend', `<svg class="gsetas" aria-hidden="true"><defs><marker id="gpta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>
    ${l.mov.map(([i, j]) => svg(i, j, 'mov')).join('')}${l.troca.map(([i, j]) => svg(i, j, 'troca')).join('')}</svg>`);
  l.mov.concat(l.troca).forEach(([, j]) => { w2[j].classList.add('galvo'); w2[j].style.setProperty('--n2', d); });
  l.novo.forEach(j => { w2[j].classList.add('gnovo'); w2[j].style.setProperty('--n2', d); });
  l.sai.forEach(i => { w1[i].classList.add('gsai'); w1[i].style.setProperty('--n2', d); });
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
    u.voice = bestVoice(lang === 'en' ? 'en' : 'pt');
    if (!u.voice) { gTimer = setTimeout(gAudio.onended, text.length / 14 * 1000); return; } // sem voz do idioma: legenda sozinha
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
    if (s.show.k === 'pair') requestAnimationFrame(() => setas($('gBoard').querySelector('.gpair'), s.show.items));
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
    { const bl = $('gBoard').querySelector('.gblank'); bl.textContent = s.show.opts[s.show.ok]; bl.classList.add('gfill'); }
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
