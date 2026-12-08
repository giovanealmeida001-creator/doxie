// ---------- Primeiros Passos: joguinho de iniciante ----------
// Cada lição (passos/licoes.js) vira uma fila de exercícios; errar tira uma vida e a questão volta no fim da fila.
const PS = () => (st.passos ||= { stars: {}, xp: 0, streak: 0, day: '' });
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n, not) => shuffle(a.filter(x => x !== not)).slice(0, n);
const bare = s => s.replace(/[^A-Za-z' ]/g, '').split(' ').filter(Boolean); // palavras sem pontuação
const sayEn = w => play(`audio/w/${encodeURIComponent(w.toLowerCase())}.mp3`, w);
const sig = w => w[1].split(" · ")[0]; // nas perguntas, sem a dica ("A de apple" entregaria a resposta)
const sayW = w => w[3] ? play(`audio/${w[3]}`, w[0]) : sayEn(w[0]); // letras e sons têm áudio próprio (audio/l/, exemplo)
const sayPhrase = (L, i) => play(`audio/p/${L.id}-${i}.mp3`, L.phrases[i][0]);
const today = () => new Date().toISOString().slice(0, 10);

// Ninguém monta frase com palavra que nunca viu: cada palavra das frases que nenhuma lição anterior (nem esta)
// apresentou vira uma "palavrinha nova" (tradução em PASSOS_GLOSS), mostrada logo antes da 1ª frase que a usa
const GL = new Map(); // inglês → português, para mostrar a frase palavra por palavra
{ const visto = new Set();
  for (const L of PASSOS) {
    L.extra = [];
    if (!L.unit) continue; // letras e sons não contam como palavras
    L.words.forEach(w => { GL.set(w[0].toLowerCase(), w[1]); w[0].toLowerCase().split(' ').forEach(x => visto.add(x)); });
    L.phrases.forEach((ph, i) => bare(ph[0]).forEach((x, j) => { const k = x.toLowerCase();
      if (!visto.has(k)) { visto.add(k); L.extra.push({ i, w: [j ? x : k, PASSOS_GLOSS[k] || ''] }); } }));
  }
  Object.entries(PASSOS_GLOSS).forEach(([k, v]) => GL.has(k) || GL.set(k, v));
}
const gloss = en => { const t = bare(en), out = [];
  for (let i = 0; i < t.length; i++) { const dois = `${t[i]} ${t[i + 1]}`.toLowerCase(); // "thank you", "wake up"
    if (GL.has(dois)) out.push([t[i] + ' ' + t[++i], GL.get(dois)]); else out.push([t[i], GL.get(t[i].toLowerCase()) || '']); }
  return out; };
{ const falta = PASSOS.flatMap(L => L.phrases.flatMap(ph => gloss(ph[0]).filter(g => !g[1]).map(g => g[0])));
  console.assert(!falta.length, 'palavra de frase sem tradução: ' + falta); }

// Dificuldade cresce com a unidade: mais blocos falsos, mais frases só de ouvido e palavras para digitar.
function buildQueue(L) {
  const W = L.words, q = [], u = L.unit || 1;
  W.forEach(w => q.push({ t: 'intro', w }, { t: 'new', w, opts: shuffle([w, ...pick(W, 3, w)]) })); // primeiro mostra, depois pergunta
  q.push({ t: 'match' });
  pick(W, 2).forEach(w => q.push({ t: 'trans', w, opts: shuffle([w, ...pick(W, 3, w)]) }));
  pick(W, 2).forEach(w => q.push({ t: 'listen', w, opts: shuffle([w, ...pick(W, 3, w)]) }));
  if (u >= 2) pick(W, u).forEach(w => q.push({ t: 'type', w }));
  L.phrases.forEach((p, i) => {
    (L.extra || []).filter(e => e.i === i).forEach(e => q.push({ t: 'intro', w: e.w }));
    q.push({ t: 'see', i }, { t: i >= L.phrases.length - (u >= 3 ? 2 : 1) ? 'hear' : 'build', i });
  });
  return q;
}
console.assert(buildQueue({ words: [['a', 'x', ''], ['b', 'y', ''], ['c', 'z', ''], ['d', 'w', '']], phrases: [['A b.', ''], ['C d.', '']] }).length === 17, 'buildQueue');
console.assert(buildQueue({ unit: 3, words: [['a', 'x', ''], ['b', 'y', ''], ['c', 'z', ''], ['d', 'w', '']], phrases: [['A b.', ''], ['C d.', ''], ['E f.', '']] }).filter(x => x.t === 'type' || x.t === 'hear').length === 5, 'buildQueue u3');
const norm = s => s.toLowerCase().replace(/[^a-z' ]/g, '').replace(/\s+/g, ' ').trim();
console.assert(norm('  Wake  UP! ') === 'wake up', 'norm');
console.assert(bare("Hello, Lia! I'm").join() === "Hello,Lia,I'm", 'bare');

let P = null; // lição em andamento

function renderPassos() {
  $('pRun').hidden = true; $('pList').hidden = false;
  const s = PS(), nextIx = PASSOS.findIndex(L => !s.stars[L.id]);
  $('pStats').innerHTML = `<span title="Dias seguidos">🔥 <b>${s.day === today() || isYesterday(s.day) ? s.streak : 0}</b> ${s.streak === 1 ? 'dia' : 'dias'}</span><span title="Pontos">⭐ <b>${s.xp}</b> XP</span>`;
  const units = [...new Set(PASSOS.map(L => L.unit))];
  $('pList').innerHTML = units.map(u => `<h2 class="punit"><small>Unidade ${u}</small>${esc(PASSOS_UNITS[u] || '')}</h2><div class="trail" style="--lv:var(--lv-${['A1', 'A1', 'A2', 'B1'][u] || 'B2'})">${PASSOS.map((L, i) => L.unit !== u ? '' : (() => {
    const n = s.stars[L.id] || 0, locked = !n && i > 0 && !s.stars[PASSOS[i - 1].id]; // abre quando a anterior foi feita (quem já tinha progresso não perde nada)
    return `<div class="step ${n ? 'done' : ''} ${i === nextIx ? 'next' : ''} ${locked ? 'locked' : ''}" ${locked ? '' : `data-p="${L.id}" tabindex="0" role="button"`}>
      <span class="node">${locked ? '🔒' : L.emoji}</span><span class="txt"><b>${esc(L.title)}</b><small>${n ? '★'.repeat(n) + '☆'.repeat(3 - n) : locked ? 'complete a anterior para liberar' : L.words.map(w => w[0]).slice(0, 4).join(' · ') + '…'}</small></span></div>`;
  })()).join('')}</div>`).join('');
}
const isYesterday = d => d && (new Date(today()) - new Date(d)) === 864e5;
$('pList').onclick = e => { const id = e.target.closest('[data-p]')?.dataset.p; if (id) startLesson(id); };
$('pList').onkeydown = e => { if (e.key === 'Enter' && e.target.dataset.p) startLesson(e.target.dataset.p); };

function startLesson(id) {
  const L = PASSOS.find(x => x.id === id);
  P = { L, q: buildQueue(L), total: 0, done: 0, hearts: 5, errors: 0 };
  P.total = P.q.length;
  $('pList').hidden = true; $('pRun').hidden = false; $('pStats').hidden = true;
  nextEx();
}
function stopPassos() { P = null; $('pStats').hidden = false; }

function head() {
  $('pBar').style.width = (P.done / P.total * 100) + '%';
  $('pHearts').textContent = '❤️ ' + P.hearts;
}

function nextEx() {
  head(); $('pFb').hidden = true;
  const x = P.ex = P.q.shift();
  if (!x) return finish();
  const L = P.L, b = $('pBody');
  const optBtn = (w, i, label) => `<button class="popt" data-i="${i}">${label}</button>`;
  if (x.t === 'intro') { // só apresenta: ver, ouvir, saber o que é. Não vale vida.
    b.innerHTML = `<p class="ptag">🌱 ${L.unit ? 'Palavra nova' : 'Novo'}</p><div class="pintro">${x.w[2] ? `<span class="pe">${x.w[2]}</span>` : ''}
      <h2 class="pq"><button class="ib pspk" aria-label="Ouvir">🔊</button>${esc(x.w[0])}</h2><p>${esc(x.w[1])}</p></div>
      <button class="primary pcheck" id="pOk">Entendi</button>`;
    sayW(x.w);
  } else if (x.t === 'see') { // a frase antes de montar: áudio, palavra por palavra e a tradução
    const [en, pt] = L.phrases[x.i];
    b.innerHTML = `<p class="ptag">👀 Veja a frase</p><div class="pq"><button class="primary pbig pspk" aria-label="Ouvir de novo">🔊</button></div>
      <div class="pgloss">${gloss(en).map(([w, t]) => `<span><b>${esc(w)}</b><small>${esc(t)}</small></span>`).join('')}</div>
      <p class="pfrase">${esc(pt)}</p><button class="primary pcheck" id="pOk">Entendi</button>`;
    sayPhrase(L, x.i);
  } else if (x.t === 'new') {
    b.innerHTML = `<p class="ptag">${L.pergunta || 'Qual é a certa?'}</p><h2 class="pq"><button class="ib pspk" aria-label="Ouvir">🔊</button>${esc(x.w[0])}</h2>
      <div class="pgrid">${x.opts.map((w, i) => optBtn(w, i, `<span class="pe">${w[2]}</span>${esc(sig(w))}`)).join('')}</div>`;
    sayW(x.w);
  } else if (x.t === 'trans') {
    b.innerHTML = `<p class="ptag">${L.pergunta || 'O que significa?'}</p><h2 class="pq"><button class="ib pspk" aria-label="Ouvir">🔊</button>${esc(x.w[0])}</h2>
      <div class="pgrid">${x.opts.map((w, i) => optBtn(w, i, esc(sig(w)))).join('')}</div>`;
    sayW(x.w);
  } else if (x.t === 'listen') {
    b.innerHTML = `<p class="ptag">Ouça e escolha a palavra</p><div class="pq"><button class="primary pbig pspk" aria-label="Ouvir de novo">🔊</button></div>
      <div class="pgrid">${x.opts.map((w, i) => optBtn(w, i, esc(w[0]))).join('')}</div>`;
    sayW(x.w);
  } else if (x.t === 'type') {
    b.innerHTML = `<p class="ptag">Escreva o que você ouviu</p><div class="pq"><button class="primary pbig pspk" aria-label="Ouvir de novo">🔊</button></div>
      <input id="pType" class="ptype" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="digite em inglês" aria-label="Resposta em inglês">
      <button class="primary pcheck" id="pCheck" disabled>Verificar</button>`;
    $('pType').oninput = e => { $('pCheck').disabled = !e.target.value.trim(); };
    $('pType').onkeydown = e => { if (e.key === 'Enter' && e.target.value.trim()) $('pCheck').click(); };
    setTimeout(() => $('pType')?.focus(), 50);
    sayW(x.w);
  } else if (x.t === 'match') {
    const W = L.words;
    b.innerHTML = `<p class="ptag">Ligue os pares</p><div class="pmatch">
      <div>${shuffle(W).map(w => `<button class="popt" data-en="${esc(w[0])}">${esc(w[0])}</button>`).join('')}</div>
      <div>${shuffle(W).map(w => `<button class="popt" data-pt="${esc(w[0])}">${esc(sig(w))}</button>`).join('')}</div></div>`;
    P.sel = null; P.left = W.length;
  } else { // build (português → montar em inglês) ou hear (ouvir → montar)
    const [en, pt] = L.phrases[x.i], words = bare(en);
    const others = L.phrases.flatMap(p => bare(p[0])).filter(w => !words.includes(w));
    x.tiles = shuffle([...words, ...pick([...new Set(others)], (L.unit || 1) + 1)]);
    b.innerHTML = `<p class="ptag">${x.t === 'hear' ? 'Ouça e monte a frase' : 'Monte em inglês'}</p>
      <div class="pq">${x.t === 'hear' ? '<button class="primary pbig pspk" aria-label="Ouvir de novo">🔊</button>' : `<h2>${esc(pt)}</h2>`}</div>
      <div class="pline" id="pAns"></div>
      <div class="ptiles">${x.tiles.map((w, i) => `<button class="ptile" data-t="${i}">${esc(w)}</button>`).join('')}</div>
      <button class="primary pcheck" id="pCheck" disabled>Verificar</button>`;
    if (x.t === 'hear') sayPhrase(L, x.i);
  }
}

$('pBody').onclick = e => {
  const x = P?.ex, btn = e.target.closest('button');
  if (!x || !btn || !$('pFb').hidden) return;
  if (btn.classList.contains('pspk')) return x.t === 'hear' || x.t === 'see' ? sayPhrase(P.L, x.i) : sayW(x.w);
  if (btn.id === 'pOk') { P.done++; return nextEx(); }
  if (x.t === 'match') return matchTap(btn);
  if (btn.dataset.i != null) { // escolha única: responde ao tocar
    const w = x.opts[+btn.dataset.i], ok = w === x.w;
    btn.classList.add(ok ? 'ok' : 'no');
    return answer(ok, x.t === 'trans' || x.t === 'new' ? `${x.w[0]} = ${x.w[1]}` : x.w[0]);
  }
  if (btn.dataset.t != null) { // bloco da frase: vai e volta entre o banco e a linha
    const ans = $('pAns');
    (btn.parentNode === ans ? btn.closest('#pBody').querySelector('.ptiles') : ans).append(btn);
    $('pCheck').disabled = !ans.children.length;
    return sayEn(btn.textContent);
  }
  if (btn.id === 'pCheck' && x.t === 'type') return answer(norm($('pType').value) === norm(x.w[0]), `${x.w[0]} = ${x.w[1]}`);
  if (btn.id === 'pCheck') {
    const [en] = P.L.phrases[x.i], got = [...$('pAns').children].map(b => b.textContent);
    return answer(got.join(' ') === bare(en).join(' '), en);
  }
};

function matchTap(btn) {
  if (btn.disabled) return;
  if (btn.dataset.en) sayW(P.L.words.find(w => w[0] === btn.dataset.en));
  if (!P.sel || (!!P.sel.dataset.en === !!btn.dataset.en)) { // primeira escolha, ou trocou dentro da mesma coluna
    P.sel?.classList.remove('sel'); P.sel = btn; btn.classList.add('sel'); return;
  }
  const a = P.sel, ok = (a.dataset.en || a.dataset.pt) === (btn.dataset.en || btn.dataset.pt);
  a.classList.remove('sel'); P.sel = null;
  beep(ok);
  if (ok) { a.disabled = btn.disabled = true; a.classList.add('ok'); btn.classList.add('ok'); if (!--P.left) setTimeout(() => answer(true, ''), 400); }
  else [a, btn].forEach(b => { b.classList.add('no'); setTimeout(() => b.classList.remove('no'), 450); });
}

function answer(ok, right) {
  const x = P.ex;
  beep(ok); reage(ok);
  if (ok) { P.done++; ponto('certo'); }
  else { P.hearts--; P.errors++; P.q.push(x); } // volta no fim da fila
  if (ok && (x.t === 'build' || x.t === 'hear')) sayPhrase(P.L, x.i);
  head();
  const fb = $('pFb');
  fb.className = 'pfb ' + (ok ? 'ok' : 'no'); fb.hidden = false;
  fb.innerHTML = `<div><b>${ok ? pick(['Muito bem!', 'Isso aí!', 'Perfeito!', 'Mandou bem!'], 1)[0] : 'Quase!'}</b>
    ${!ok && right ? `<small>Resposta certa: ${esc(right)}</small>` : ''}</div>
    <button class="primary" id="pGo">${P.hearts ? 'Continuar' : 'Ver resultado'}</button>`;
  $('pGo').focus();
}
$('pFb').onclick = e => { if (e.target.id === 'pGo') P.hearts ? nextEx() : finish(); };

function finish() {
  const s = PS(), L = P.L, won = P.hearts > 0;
  $('pFb').hidden = true;
  if (won) {
    const stars = P.errors <= 1 ? 3 : P.errors <= 3 ? 2 : 1, xp = 10 + stars * 5;
    s.stars[L.id] = Math.max(stars, s.stars[L.id] || 0); s.xp += xp;
    if (s.day !== today()) { s.streak = isYesterday(s.day) ? s.streak + 1 : 1; s.day = today(); }
    save(); ponto('licao');
    $('pBar').style.width = '100%';
    $('pBody').innerHTML = `<div class="pend"><img class="pdoxie" src="${DX('comemorando')}" alt=""><h2>Lição completa!</h2>
      <p class="pstars">${'★'.repeat(stars)}<span>${'☆'.repeat(3 - stars)}</span></p>
      <p class="muted">+${xp} XP · 🔥 ${s.streak} ${s.streak === 1 ? 'dia seguido' : 'dias seguidos'}</p>
      <button class="primary pcheck" id="pDone">Continuar</button></div>`;
  } else {
    $('pBody').innerHTML = `<div class="pend"><img class="pdoxie" src="${DX('confuso')}" alt=""><h2>Acabaram as vidas</h2>
      <p class="muted">Tudo bem errar: é assim que se aprende. Vamos de novo?</p>
      <button class="primary pcheck" id="pRetry">Tentar de novo</button><button class="pcheck" id="pDone">Voltar</button></div>`;
  }
}
$('pRun').addEventListener('click', e => {
  if (e.target.id === 'pDone') { stopPassos(); renderPassos(); }
  if (e.target.id === 'pRetry') startLesson(P.L.id);
  if (e.target.closest('#pQuit')) { stopPassos(); renderPassos(); }
});
