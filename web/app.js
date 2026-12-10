// Doxie — leitor de inglês com tradução, vocabulário e revisão espaçada.
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const LIB = window.LIB || {};
const KEY = 'leituraviva';
// shortcut: tudo no localStorage (~5 MB); PDFs muito grandes pedem IndexedDB quando virar app
const st = Object.assign({ words: {}, cards: [], imported: [], done: {}, page: {}, tcache: {}, level: 'A1', look: {} },
  JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(st)); }
  catch { st.tcache = {}; localStorage.setItem(KEY, JSON.stringify(st)); } // cache de tradução é descartável
};
const $ = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Texto: frases e palavras ----------
// Mesma regra de frases do gerar-audio.mjs: a frase N do texto toca audio/<id>/sN.mp3
const SENT = /[^.!?\n]+(?:[.!?]+["”’']?|$)/g;
const sentences = p => (p.match(SENT) || []).filter(s => s.trim());
const tokenize = s => s.split(/(\b[A-Za-z][A-Za-z']*\b)/); // palavras nos índices ímpares
console.assert(tokenize('Hi, you!').filter((_, i) => i % 2).join() === 'Hi,you', 'tokenize');
console.assert(sentences('One. Two? Three').length === 3, 'sentences');

const allTexts = () => [...LEVELS.flatMap(l => (LIB[l] || []).map(t => ({ ...t, level: l }))), ...st.imported.map(t => ({ ...t, level: 'PDF' }))];
const findText = id => allTexts().find(t => t.id === id);
let glossario = null;
const doGlossario = term => {
  if (!glossario) { glossario = {}; for (const t of allTexts()) for (const [k, v] of Object.entries(t.vocab || {})) glossario[k.toLowerCase()] ||= v; }
  return glossario[term.toLowerCase()];
};

// Divide textos longos em páginas de ~450 palavras sem quebrar parágrafos
function pages(text) {
  const out = []; let cur = [], n = 0;
  for (const p of text.split(/\n+/).filter(p => p.trim())) {
    const c = p.split(/\s+/).length;
    if (n && n + c > 450) { out.push(cur); cur = []; n = 0; }
    cur.push(p); n += c;
  }
  if (cur.length) out.push(cur);
  return out;
}

// ---------- Tradução ----------
async function translate(q) {
  const k = q.toLowerCase();
  if (st.tcache[k]) return st.tcache[k];
  let tr = '';
  // shortcut: endpoints públicos sem chave; para a Play Store, trocar por uma API paga com chave no servidor
  try {
    const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(5000) });
    tr = (await r.json())[0].map(x => x[0]).join('');
  } catch {
    try {
      const r = await fetch('https://api.mymemory.translated.net/get?langpair=en|pt-BR&q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(5000) });
      tr = (await r.json()).responseData.translatedText;
    } catch { return 'sem conexão para traduzir'; }
  }
  st.tcache[k] = tr; save();
  return tr;
}

// ---------- Áudio ----------
const player = new Audio();
// Voz do sistema só do idioma pedido: sem ela, o celular cai na voz padrão e fala com sotaque errado (relato: "áudio em espanhol")
// macho: o Doxie fala com voz masculina quando o aparelho tem uma (pelo nome; muitas vozes do Android não dizem)
const bestVoice = (lang = 'en', macho) => {
  const vs = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
  const m = macho && vs.find(v => /\b(male|man|guy|david|mark|andrew|brian|christopher|eric|roger|steffan|daniel|james|george|fred|alex)\b/i.test(v.name) && !/female/i.test(v.name));
  return m || vs.find(v => /natural|online/i.test(v.name)) || vs.find(v => /google/i.test(v.name)) || vs[0] || null;
};
speechSynthesis.getVoices(); // no Android a lista chega depois: pede cedo para já estar pronta no primeiro clique
// Toca o MP3 neural gerado; se não existir (PDF importado, palavra nova), usa a melhor voz do sistema
// retry: tenta criar o MP3 que falta antes de cair na voz do sistema
function play(src, text, onend, retry, voz) {
  speechSynthesis.cancel();
  // "Woof!" (palavra ou frase do Doxie): latido de verdade no lugar da voz (labrador George, domínio público, Wikimedia Commons)
  if (/^\s*(woof\W*)+$/i.test(text || '')) { src = 'audio/latido.ogg'; text = ''; retry = null; }
  player.onended = onend || null;
  const speak = async () => {
    // no PC: voz natural na hora (palavra da conversa, legenda, PDF); a do sistema só se ela falhar
    const atual = player.src;
    const mp3 = src && window.desktop?.voz && await Promise.race([window.desktop.voz(text).catch(() => null), new Promise(ok => setTimeout(ok, 8000, null))]);
    if (mp3 && player.src === atual) { const url = URL.createObjectURL(new Blob([mp3], { type: 'audio/mpeg' })); player.onerror = null; player.onended = () => { URL.revokeObjectURL(url); onend?.(); }; player.src = url; return player.play().catch(() => {}); }
    if (mp3) return; // outro áudio pediu a vez enquanto gerava
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.voice = bestVoice('en', voz === 'm');
    if (!u.voice) return onend?.(); // sem voz inglesa no aparelho: silêncio é melhor que outro idioma
    u.onend = onend || null;
    speechSynthesis.speak(u);
  };
  // só quando o MP3 não carrega; play() também rejeita quando outro áudio pede a vez, e aí não é falha
  player.onerror = async () => {
    const mine = player.src;
    if (retry && await retry().catch(() => false) && player.src === mine) { // o clique ainda é o mesmo
      player.onerror = speak; player.src = src + '?novo=' + Date.now();
      return player.play().catch(() => {});
    }
    if (player.src === mine) speak();
  };
  player.src = src;
  player.play().catch(() => {});
}
// Palavra sem áudio (legenda, PDF): o transcritor do PC grava com a voz natural na hora; sem ele, voz do sistema
const genWord = w => fetch(`http://127.0.0.1:8179/palavra?w=${encodeURIComponent(w)}`, { method: 'POST', signal: AbortSignal.timeout(8000) }).then(r => r.json()).then(r => r.ok);
const sayWord = w => { pauseReading(); const k = w.toLowerCase(); play(`audio/w/${encodeURIComponent(k)}.mp3`, w, null, () => genWord(k)); };

// ---------- Navegação ----------
function show(v) {
  document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === v));
  document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  hidePop(); stopReading(); stopGram();
  if (v === 'vLib') renderLib();
  if (v === 'vVocab') renderVocab();
  if (v === 'vReview') renderReview();
  if (v === 'vLook') renderLook();
  if (v === 'vGram') renderGram();
  if (v === 'vSubs') { if (isPC) renderSubs(); renderFilmes(); } // celular: a aba só tem os filmes
  if (v === 'vFalar' || v === 'vIA') renderFalar();
  if (v === 'vStart') renderPassos(); else if (typeof stopPassos === 'function') stopPassos();
  scrollTo(0, 0);
}
document.querySelectorAll('nav.tabs button').forEach(b => b.onclick = () => { show(b.dataset.v); menu(false); });
document.addEventListener('click', e => { const v = e.target.closest('[data-ir]')?.dataset.ir; if (v && !e.target.closest('#vGuia')) show(v); }); // no Guia já tem o seu
// Menu lateral
const menu = abre => { document.body.classList.toggle('menu-aberto', abre); $('menuBtn').setAttribute('aria-expanded', abre); $('menuBtn').setAttribute('aria-label', abre ? 'Fechar o menu' : 'Abrir o menu'); if (abre) (document.querySelector('nav.tabs button.on') || document.querySelector('nav.tabs button'))?.focus(); };
$('menuBtn').onclick = () => menu(!document.body.classList.contains('menu-aberto'));
$('menuFundo').onclick = () => menu(false);
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-aberto')) { menu(false); $('menuBtn').focus(); } });
// Guia: cada hábito leva direto para a ferramenta; Legendas só existe na versão de PC
$('vGuia').onclick = e => { const b = e.target.closest('[data-ir]'); if (!b) return; if (b.dataset.modo) falarModo = b.dataset.modo; show(b.dataset.ir); scrollTo(0, 0); };
if (!window.desktop) document.querySelectorAll('#vGuia .sopc').forEach(c => c.hidden = true);

// ---------- Biblioteca ----------
// capa = primeira ilustração do texto; PDF importado não tem imagem
const cover = (t, k = 0) => t.level === 'PDF' || !t.scenes ? '' : `images/${t.id}/p${k}.webp`;
function renderLib() {
  // "Continuar lendo": o último texto aberto, com a imagem da página onde parou
  const last = st.last && findText(st.last);
  if (last) {
    const pg = pages(last.text), p = Math.min(st.page[last.id] || 0, pg.length - 1), k = pg.slice(0, p).flat().length;
    const pct = Math.round((p + 1) / pg.length * 100);
    $('resume').innerHTML = `<button class="resume" data-id="${last.id}" style="${cover(last, k) ? `background-image:url(${cover(last, k)})` : ''}">
      <span class="rinfo"><small>Continuar lendo · ${last.level === 'PDF' ? 'PDF' : last.level}</small><b>${esc(last.title)}</b>
      <span class="prog"><span><i style="width:${pct}%"></i></span>${pg.length > 1 ? `página ${p + 1} de ${pg.length}` : st.done[last.id] ? 'lido' : 'em andamento'}</span></span></button>`;
  } else $('resume').innerHTML = '';
  $('levels').innerHTML = [...LEVELS, 'PDF'].map(l =>
    `<button data-l="${l}" class="${st.level === l ? 'on' : ''}" style="--lv:var(--lv-${l})">${l === 'PDF' ? 'Meus PDFs' : l} <small>${l === 'PDF' ? st.imported.length : (LIB[l] || []).length}</small></button>`).join('');
  $('importBox').hidden = st.level !== 'PDF';
  const list = st.level === 'PDF' ? st.imported.map(t => ({ ...t, level: 'PDF' })) : (LIB[st.level] || []).map(t => ({ ...t, level: st.level }));
  $('list').className = list.length ? 'grid' : '';
  $('list').innerHTML = list.length ? list.map(t => {
    const words = t.text.split(/\s+/).length, c = cover(t);
    return `<div class="tcard" data-id="${t.id}" tabindex="0" role="button" aria-label="${esc(t.title)}">
      ${c ? `<div class="cover" style="background-image:url(${c})"></div>` : `<div class="cover blank">${esc(t.title[0] || '?')}</div>`}
      <div class="meta"><b>${esc(t.title)}</b><small>${words} palavras${t.vocab ? ' · ' + Object.keys(t.vocab).length + ' novas' : ''}</small>${t.aula && GRAMMAR.find(l => l.id === t.aula) ? `<small class="taula">📘 Texto da aula “${esc(GRAMMAR.find(l => l.id === t.aula).title)}”</small>` : ''}</div>
      ${st.done[t.id] ? '<span class="done">✓ lido</span>' : ''}${t.level === 'PDF' ? `<button class="del" data-del="${t.id}" aria-label="Apagar">🗑</button>` : ''}</div>`;
  }).join('') : `<p class="muted">${st.level === 'PDF' ? 'Importe um PDF ou TXT em inglês para ler aqui.' : 'Textos deste nível em breve.'}</p>`;
}
$('resume').onclick = e => { const id = e.target.closest('[data-id]')?.dataset.id; if (id) openText(id); };
$('levels').onclick = e => { const l = e.target.closest('button')?.dataset.l; if (l) { st.level = l; save(); renderLib(); } };
$('list').onclick = e => {
  const del = e.target.dataset.del;
  if (del) { if (confirm('Apagar este texto importado?')) { st.imported = st.imported.filter(t => t.id !== del); save(); renderLib(); } return; }
  const id = e.target.closest('.tcard')?.dataset.id;
  if (id) openText(id);
};
$('list').onkeydown = e => { if (e.key === 'Enter' && e.target.classList.contains('tcard')) openText(e.target.dataset.id); };

// ---------- Importar PDF / TXT ----------
$('importBtn').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  $('importMsg').textContent = 'Lendo ' + f.name + '…';
  try {
    let raw;
    if (/\.pdf$/i.test(f.name)) {
      const pdfjs = await import('./vendor/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';
      const doc = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
      const parts = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const c = await (await doc.getPage(i)).getTextContent();
        parts.push(c.items.map(it => it.str + (it.hasEOL ? '\n' : '')).join(''));
        $('importMsg').textContent = `Lendo página ${i} de ${doc.numPages}…`;
      }
      raw = parts.join('\n');
    } else raw = await f.text();
    const text = cleanText(raw);
    if (text.split(/\s+/).length < 5) throw new Error('Não encontrei texto. PDFs escaneados (imagem) não têm texto para extrair.');
    st.imported.push({ id: 'pdf-' + Date.now(), title: f.name.replace(/\.\w+$/, ''), text });
    save(); $('importMsg').textContent = ''; renderLib();
  } catch (err) { $('importMsg').textContent = 'Erro: ' + err.message; }
};
// Junta linhas quebradas do PDF e mantém parágrafos (linha que termina em pontuação)
function cleanText(t) {
  return t.replace(/\r/g, '').replace(/-\n(?=[a-z])/g, '')
    .replace(/([.!?:"”])[ \t]*\n/g, '$1\n\n').replace(/([^\n])\n(?!\n)/g, '$1 ')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
console.assert(cleanText('Hello wor-\nld and\nmore.\nNext line') === 'Hello world and more.\nNext line', 'cleanText');

// ---------- Leitor ----------
let cur = null; // {t, pages, p}
function openText(id) {
  const t = findText(id); if (!t) return;
  cur = { t, pages: pages(t.text), p: st.page[id] || 0 };
  st.last = id; save();
  show('vRead');
  $('rTitle').textContent = t.title;
  $('rLevel').textContent = t.level === 'PDF' ? 'Meu PDF' : t.level;
  $('rLevel').style.setProperty('--lv', `var(--lv-${t.level})`);
  renderPage();
}
function renderPage() {
  const { t, pages: pg } = cur;
  cur.p = Math.min(cur.p, pg.length - 1);
  const vocab = t.vocab || {}, gir = t.girias || {}, notas = []; // gírias: número no texto e explicação no rodapé da página
  // índice da primeira frase desta página, para casar com audio/<id>/sN.mp3
  let n = pg.slice(0, cur.p).flat().reduce((a, p) => a + sentences(p).length, 0);
  let k = pg.slice(0, cur.p).flat().length; // índice do parágrafo → images/<id>/p<k>.webp
  $('text').innerHTML = pg[cur.p].map(p => `<p data-k="${k++}">` + sentences(p).map(s => {
    const ex = exprRanges(s, { ...t.expr, ...gir });
    let pos = 0, sup = '';
    return `<span class="s" data-i="${n++}">` + tokenize(s).map((x, i) => {
      const at = pos; pos += x.length;
      if (!(i % 2)) return esc(x);
      const e = ex.find(r => at >= r.a && at < r.b);
      if (e && gir[e.key] && at + x.length >= e.b) sup += `<sup class="nota">${notas.push(e.key)}</sup>`; // fora da frase: não entra na tradução
      return `<span class="w${e ? (gir[e.key] ? ' gir' : ' ex') : vocab[x.toLowerCase()] ? ' new' : ''}" tabindex="0" data-w="${x.toLowerCase()}"${e ? ` data-ex="${esc(e.key)}"` : ''}>${x}</span>`;
    }).join('') + '</span>' + sup;
  }).join('') + '</p>').join('')
    + (notas.length ? `<aside class="rodape"><b>Gírias e fala informal (inglês americano)</b>${notas.map((k, i) => `<div><sup>${i + 1}</sup> <i>${esc(k)}</i>: ${esc(gir[k])}</div>`).join('')}</aside>` : '');
  $('pageInfo').textContent = pg.length > 1 ? `Página ${cur.p + 1} de ${pg.length}` : '';
  $('prev').hidden = cur.p === 0;
  $('next').textContent = cur.p < pg.length - 1 ? 'Próxima →' : (st.done[t.id] ? '✓ Lido' : 'Marcar como lido ✓');
  paintWords();
  resumeAt = null;
  $('stage').querySelector('.frame').classList.toggle('none', !t.scenes?.length);
  shownScene = null; setScene(+document.querySelector('#text p')?.dataset.k || 0);
  watchScroll();
  scrollTo(0, 0);
}

// ---------- Imagem única que acompanha o texto ----------
let shownScene = null, sceneFlip = false, scrollObs = null;
function setScene(k) {
  const t = cur?.t;
  if (!t?.scenes?.[k] || shownScene === k) return;
  shownScene = k;
  const next = sceneFlip ? $('sceneA') : $('sceneB'), prev = sceneFlip ? $('sceneB') : $('sceneA');
  sceneFlip = !sceneFlip;
  next.onload = () => { next.classList.add('on'); prev.classList.remove('on'); }; // troca suave só quando a nova carregou
  next.onerror = () => {}; // imagem ainda não gerada: mantém a anterior
  next.alt = t.scenes[k];
  next.src = `images/${t.id}/p${k}.webp`;
}
// Lendo sem áudio: a imagem segue o parágrafo que está logo abaixo do quadro
function watchScroll() {
  scrollObs?.disconnect();
  const top = $('stage').offsetHeight;
  scrollObs = new IntersectionObserver(es => {
    if (reading) return; // durante a narração quem manda é a frase lida
    const vis = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (vis) setScene(+vis.target.dataset.k);
  }, { rootMargin: `-${top}px 0px -55% 0px` });
  document.querySelectorAll('#text p').forEach(p => scrollObs.observe(p));
}
// Onde cada expressão (ex.: "give up") aparece na frase, por posição de caractere
function exprRanges(s, expr = {}) {
  const out = [];
  for (const key of Object.keys(expr)) {
    const re = new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}\\b`, 'gi');
    for (const m of s.matchAll(re)) out.push({ a: m.index, b: m.index + m[0].length, key });
  }
  return out;
}
console.assert(exprRanges('He gave up. Give up!', { 'give up': 'x' }).length === 1, 'exprRanges');
function paintWords() {
  document.querySelectorAll('#text .w, .lgs .w').forEach(el => {
    el.classList.toggle('learning', st.words[el.dataset.w] === 'learning');
    el.classList.toggle('known', st.words[el.dataset.w] === 'known');
  });
}
$('back').onclick = () => show('vLib');
$('prev').onclick = () => { stopReading(); cur.p--; st.page[cur.t.id] = cur.p; save(); renderPage(); };
$('next').onclick = () => {
  stopReading();
  if (cur.p < cur.pages.length - 1) { cur.p++; st.page[cur.t.id] = cur.p; save(); renderPage(); ponto('pagina'); }
  else { const novo = !st.done[cur.t.id], id = cur.t.id; st.done[id] = true; save(); show('vLib'); if (novo) ponto('texto'); window.guiaFeito?.('ler', id); }
};

// Audiolivro: lê a página frase por frase e destaca a atual
let reading = false, resumeAt = null; // resumeAt = frase onde a narração pausou
let ouvirTudo = false; // ligado pelo estudo guiado (plano.js)
function stopReading() {
  ouvirTudo = false; reading = false; player.pause(); player.onended = null; speechSynthesis.cancel();
  document.querySelectorAll('.s.reading').forEach(s => s.classList.remove('reading'));
  resumeAt = null;
  $('play').textContent = '▶ Ouvir';
}
// Pausa mantendo a frase atual destacada; "Continuar" retoma dela
function pauseReading() {
  if (!reading) return;
  reading = false; player.pause(); player.onended = null; speechSynthesis.cancel();
  resumeAt = document.querySelector('#text .s.reading');
  $('play').textContent = '▶ Continuar';
}
function readFrom(el) {
  document.querySelectorAll('.s.reading').forEach(x => x.classList.remove('reading'));
  // estudo guiado "ouvir": a narração segue página por página até o fim do texto
  if (!el && reading && ouvirTudo && cur.pages[cur.p + 1]) { cur.p++; st.page[cur.t.id] = cur.p; save(); renderPage(); return readFrom(document.querySelector('#text .s')); }
  if (!el && reading && ouvirTudo) { stopReading(); return window.guiaFeito?.('ouvir', cur.t.id); }
  if (!el || !reading) return stopReading();
  el.classList.add('reading');
  setScene(+el.closest('p').dataset.k);
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const next = () => reading && readFrom(document.querySelector(`#text .s[data-i="${+el.dataset.i + 1}"]`));
  play(`audio/${cur.t.id}/s${el.dataset.i}.mp3`, el.textContent, next);
}
$('play').onclick = () => {
  if (reading) return pauseReading();
  hidePop(); reading = true; $('play').textContent = '❚❚ Pausar';
  readFrom(resumeAt?.isConnected ? resumeAt : document.querySelector('#text .s'));
};
// ⏮ ⏭ 🔁: pula uma frase (ou repete, d = 0) e lê dali (vira a página se precisar)
function skipSentence(d) {
  const at = document.querySelector('#text .s.reading') || (resumeAt?.isConnected && resumeAt);
  let el = at ? document.querySelector(`#text .s[data-i="${+at.dataset.i + d}"]`) : document.querySelector('#text .s');
  if (!el && at && cur.pages[cur.p + d]) {
    cur.p += d; st.page[cur.t.id] = cur.p; save(); renderPage();
    const all = document.querySelectorAll('#text .s');
    el = d > 0 ? all[0] : all[all.length - 1];
  }
  if (!el) return;
  hidePop(); reading = true; $('play').textContent = '❚❚ Pausar';
  readFrom(el);
}
$('sPrev').onclick = () => skipSentence(-1);
$('sNext').onclick = () => skipSentence(1);
$('sAgain').onclick = () => skipSentence(0); // repete a frase atual (ou começa da primeira)

// ---------- Popup: palavra ou frase selecionada ----------
const pop = $('pop');
let sel = null; // {term, ctx, kind}
function hidePop() { pop.style.display = 'none'; }
let popRect = null;
// Abaixo da palavra; se não cabe (palavra perto do fim da tela, ou atrás da faixa do Guia), abre acima dela
function placePop(rect = popRect) {
  if (!rect) return;
  popRect = rect;
  pop.style.display = 'block';
  pop.style.left = Math.max(8, Math.min(innerWidth - 298, rect.left + scrollX - 100)) + 'px';
  const h = pop.offsetHeight, faixa = document.body.classList.contains('com-guia') ? $('gBanner').offsetHeight + 24 : 0;
  const cabeAbaixo = rect.bottom + 8 + h <= innerHeight - faixa - 8;
  pop.style.top = (cabeAbaixo || rect.top - h - 8 < 8 ? rect.bottom + 8 : rect.top - h - 8) + scrollY + 'px';
}
// src: de onde veio (legenda); sem src, a palavra é do texto aberto na Biblioteca
// mudo: palavra da legenda de filme; a voz atrapalharia o filme, quem quiser ouvir clica no 🔊
async function openPop(term, ctx, rect, kind, src, mudo) {
  sel = { term, ctx, kind, src };
  $('pTerm').textContent = term;
  const giria = kind === 'expr' && !src && cur?.t.girias?.[term]; // gíria: avisa que é fala informal
  if (giria) $('pTerm').insertAdjacentHTML('beforeend', ' <small class="tgir">gíria · informal</small>');
  $('pTr').textContent = '…';
  $('pCtx').innerHTML = kind !== 'phrase' ? `<i>${esc(ctx)}</i><br><a href="#" id="ctxTr">Traduzir a frase</a>` : '';
  $('pBtns').innerHTML = kind === 'word'
    ? '<button id="bKnow" style="background:var(--ok);color:#fff">Sei</button><button id="bLearn" style="background:var(--learn)">Aprender</button>'
    : '<button id="bSave" style="background:var(--learn)">Salvar no vocabulário</button>';
  placePop(rect);
  if (!mudo) sayOrRead(term, kind);
  if (kind === 'word') ponto('busca');
  const vocab = (!src && cur?.t.vocab) || {};
  const tr = (kind === 'word' && vocab[term.toLowerCase()]) || (kind === 'expr' && !src && (cur?.t.expr?.[term] || cur?.t.girias?.[term])) || await translate(term);
  if (sel?.term === term) { sel.meaning = tr; $('pTr').textContent = tr; placePop(); } // a tradução muda a altura da caixa
}
const sayOrRead = (term, kind) => kind === 'word' ? sayWord(term) : (pauseReading(), play('', term));

$('text').addEventListener('click', e => {
  if (!e.target.classList.contains('w') || String(getSelection()).trim().includes(' ')) return;
  const ex = e.target.dataset.ex;
  if (ex) return openPop(ex, e.target.closest('.s').textContent.trim(), e.target.getBoundingClientRect(), 'expr');
  openPop(e.target.textContent, e.target.closest('.s').textContent.trim(), e.target.getBoundingClientRect(), 'word');
});
$('text').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('w')) e.target.click(); });
// Seleção de várias palavras → traduz a frase inteira
const onSelect = () => setTimeout(() => {
  const s = getSelection(), q = String(s).replace(/\s+/g, ' ').trim();
  if (!q.includes(' ') || q.length > 600) return;
  const node = s.anchorNode?.parentElement?.closest('.s');
  openPop(q, node ? node.textContent.trim() : q, s.getRangeAt(0).getBoundingClientRect(), 'phrase', node?.dataset.src, !!node?.closest('#vdSub, #vdList, #lgNow, #lgLog'));
}, 10);
$('text').addEventListener('mouseup', onSelect);
$('text').addEventListener('touchend', onSelect);
document.addEventListener('mousedown', e => { if (!pop.contains(e.target) && !e.target.classList.contains('w')) hidePop(); });

pop.addEventListener('click', async e => {
  e.preventDefault();
  const id = e.target.id;
  if (id === 'say') sayOrRead(sel.term, sel.kind);
  if (id === 'ctxTr') e.target.outerHTML = esc(await translate(sel.ctx));
  if (id === 'bKnow') { st.words[sel.term.toLowerCase()] = 'known'; save(); paintWords(); hidePop(); }
  if (id === 'bLearn' || id === 'bSave') {
    if (sel.kind === 'word') st.words[sel.term.toLowerCase()] = 'learning';
    addCard(sel); save(); paintWords(); hidePop();
  }
});

// ---------- Cartões e revisão espaçada (estilo SM-2) ----------
const DAY = 864e5;
function addCard({ term, ctx, kind, meaning, src }) {
  if (st.cards.some(c => c.term.toLowerCase() === term.toLowerCase() && c.ctx === ctx)) return;
  st.cards.push({ id: Date.now() + Math.random(), term, ctx, kind, meaning: meaning || '', ctxTr: '', src: src || cur?.t.title || '', due: Date.now(), ivl: 0, ease: 2.5, reps: 0 });
  updateDue(); ponto('salva');
}
// nota: 0 errei, 1 difícil, 2 bom, 3 fácil
function schedule(c, g, now = Date.now()) {
  if (g === 0) { c.reps = 0; c.ivl = 0; c.ease = Math.max(1.3, c.ease - 0.2); c.due = now + 10 * 60e3; return c; }
  c.reps++;
  c.ease = Math.max(1.3, c.ease + [0, -0.15, 0, 0.15][g]);
  c.ivl = c.reps === 1 ? [0, 1, 1, 4][g] : c.reps === 2 ? [0, 2, 3, 6][g] : Math.round(c.ivl * c.ease * [0, 0.8, 1, 1.3][g]);
  c.due = now + c.ivl * DAY;
  return c;
}
{ const c = schedule(schedule({ reps: 0, ivl: 0, ease: 2.5 }, 2, 0), 2, 0);
  console.assert(c.ivl === 3 && c.due === 3 * DAY, 'schedule bom');
  console.assert(schedule({ ...c }, 0, 0).reps === 0, 'schedule errei'); }

const dueCards = () => st.cards.filter(c => c.due <= Date.now());
const updateDue = () => { const n = dueCards().length; for (const id of ['due', 'dueMenu']) { $(id).textContent = n || ''; $(id).hidden = !n; } };
const hl = (ctx, term) => esc(ctx).replace(new RegExp(`\\b(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'i'), '<b style="color:var(--accent)">$1</b>');
const when = d => { const days = Math.round((d - Date.now()) / DAY); return days <= 0 ? 'hoje' : days === 1 ? 'amanhã' : `em ${days} dias`; };

function renderReview() {
  updateDue();
  const c = dueCards()[0];
  if (!c) { $('reviewBox').innerHTML = `<p class="muted">Nada para revisar agora. ${st.cards.length ? 'Volte ' + when(Math.min(...st.cards.map(c => c.due))) + '.' : 'Salve palavras ou frases enquanto lê.'}</p>`; return; }
  window.variaFrase?.(c); // outra frase com a mesma palavra a cada revisão
  // depois de 2 acertos, o cartão vira "complete a frase": a palavra some e a pessoa tem que lembrar
  const re = new RegExp(`\\b${c.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), cloze = c.kind === 'word' && c.reps >= 2 && re.test(c.ctx);
  const frente = () => `${esc(c.term)} <button id="rSay" style="padding:0 6px;background:none" aria-label="Ouvir a palavra">🔊</button>`;
  const frase = () => `${hl(c.ctx, c.term)} <button id="rSayCtx" style="padding:0 6px;background:none" aria-label="Ouvir a frase">🔊</button>`;
  $('reviewBox').innerHTML = `<p class="muted">${dueCards().length} para revisar</p>
    <div class="card"><div class="front" id="rFront">${cloze ? '✍️ Complete a frase' : frente()}</div>
    ${c.kind !== 'phrase' && c.ctx ? `<div class="ctx" id="rCtx">${cloze ? esc(c.ctx).replace(re, m => `<span class="gblank">${esc(m[0])}${'_'.repeat(Math.max(3, m.length - 1))}</span>`) : frase()}</div>` : ''}
    <div class="back" id="rBack" hidden></div></div>
    <div class="bar"><button class="primary" id="rShow" style="flex:1">Mostrar resposta</button></div>
    <div class="grades" id="rGrades" hidden>
      <button data-g="0" style="background:#e5533d;color:#fff">Errei</button><button data-g="1">Difícil</button>
      <button data-g="2" style="background:var(--ok);color:#fff">Bom</button><button data-g="3" style="background:#3d8be5;color:#fff">Fácil</button></div>`;
  const liga = () => { if ($('rSay')) $('rSay').onclick = () => sayOrRead(c.term, c.kind); if ($('rSayCtx')) $('rSayCtx').onclick = () => sayOrRead(c.ctx, 'phrase'); };
  liga();
  if (!c.meaning && c.kind === 'word') c.meaning = doGlossario(c.term);
  let semNet = '';
  const busca = Promise.all([
    c.meaning || translate(c.term).then(t => { if (/^sem conex/.test(t)) semNet = t; else c.meaning = t; }),
    c.kind === 'phrase' || c.ctxTr || translate(c.ctx).then(t => { if (!/^sem conex/.test(t)) c.ctxTr = t; }),
  ]).then(save); // sem internet: mostra o aviso, mas não grava no cartão (tenta de novo na próxima revisão)
  const verso = () => { if ($('rBack')) $('rBack').innerHTML = `<div style="font-size:1.15rem">${esc(c.meaning || semNet || '…')}</div>${c.kind !== 'phrase' ? `<div class="muted" style="margin-top:8px">${esc(c.ctxTr || '…')}</div>` : ''}${c.src ? `<div class="muted" style="margin-top:8px;font-size:.8rem">de: ${esc(c.src)}</div>` : ''}`; };
  $('rShow').onclick = () => {
    $('rShow').hidden = true; $('rGrades').hidden = false; $('rBack').hidden = false;
    if (cloze) { $('rFront').innerHTML = frente(); $('rCtx').innerHTML = frase(); liga(); }
    verso(); busca.then(() => { if (dueCards()[0] === c) verso(); });
  };
  $('rGrades').onclick = e => {
    const g = e.target.dataset.g; if (g === undefined) return;
    schedule(c, +g); ponto('revisao');
    if (c.kind === 'word' && c.reps >= 5) st.words[c.term.toLowerCase()] = 'known';
    save(); renderReview();
  };
}

function renderVocab() {
  const cs = [...st.cards].sort((a, b) => a.due - b.due);
  $('vocabList').innerHTML = cs.length ? cs.map(c => `<div class="item" style="cursor:default"><div><b>${esc(c.term)}</b> — ${esc(c.meaning || '…')}
    ${c.kind !== 'phrase' ? `<br><small>${hl(c.ctx, c.term)}</small>` : ''}<br><small>revisar ${when(c.due)}</small></div>
    <button data-del="${c.id}" aria-label="Apagar">🗑</button></div>`).join('')
    : '<p class="muted">Vazio. No texto, toque em uma palavra e em "Aprender", ou selecione uma frase e "Salvar".</p>';
}
$('vocabList').onclick = e => {
  const id = e.target.dataset.del; if (!id) return;
  st.cards = st.cards.filter(c => String(c.id) !== id); save(); renderVocab(); updateDue();
};

// ---------- Aparência: tema, cor de destaque, tamanho e fonte ----------
const THEMES = {
  ipe:    { nome: 'Ipê',    bg: '#E9EDF5', paper: '#F4F6FA', ink: '#16213E', card: '#FFFFFF' },
  papel:  { nome: 'Papel',  bg: '#E4DED2', paper: '#F7F3EA', ink: '#2B2620', card: '#FFFDF8' },
  claro:  { nome: 'Claro',  bg: '#EEF0F3', paper: '#FFFFFF', ink: '#1C2430', card: '#F6F7F9' },
  sepia:  { nome: 'Sépia',  bg: '#3b2f22', paper: '#e8d5b5', ink: '#3b2a17', card: '#f5e9d3' },
  escuro: { nome: 'Escuro', bg: '#0A0F1E', paper: '#111A2E', ink: '#E6EAF2', card: '#1A2540' },
  noite:  { nome: 'Noite',  bg: '#000000', paper: '#000000', ink: '#c9c9c9', card: '#16181c' },
  menta:  { nome: 'Menta',  bg: '#17322b', paper: '#e6f2ec', ink: '#173027', card: '#ffffff' },
};
const ACCENTS = ['#F4B400', '#3D7BE0', '#0F8B7E', '#7B3FB4', '#E2557A', '#E8743B'];
const FONTS = { "'Literata', Georgia, serif": 'Livro', "'Figtree', system-ui, sans-serif": 'Moderna', 'Verdana, sans-serif': 'Larga' };
// texto escuro sobre destaque claro (amarelo), branco sobre destaque escuro
const onColor = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#16213E' : '#FFFFFF'; };
console.assert(onColor('#F4B400') === '#16213E' && onColor('#16213E') === '#FFFFFF', 'onColor');

function applyLook() {
  const L = { theme: 'escuro', accent: ACCENTS[0], fs: 1.18, font: Object.keys(FONTS)[0], ...st.look };
  const t = THEMES[L.theme] || THEMES.escuro, r = document.documentElement.style;
  for (const k of ['bg', 'paper', 'ink', 'card']) r.setProperty('--' + k, t[k]);
  r.setProperty('--accent', L.accent);
  r.setProperty('--on-accent', onColor(L.accent));
  r.setProperty('--fs', L.fs + 'rem');
  r.colorScheme = onColor(t.card) === '#FFFFFF' ? 'dark' : 'light'; // campos nativos (hora, listas, barras de rolagem) seguem o tema
  r.setProperty('--font', L.font);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.paper);
  return L;
}
function renderLook() {
  const L = applyLook();
  $('themes').innerHTML = Object.entries(THEMES).map(([k, t]) =>
    `<button data-theme="${k}" class="${L.theme === k ? 'on' : ''}"><span class="sw" style="background:${t.paper};color:${t.ink}">Aa <span style="color:${L.accent}">●</span></span><span class="nm">${t.nome}</span></button>`).join('');
  $('accents').innerHTML = ACCENTS.map(c => `<button data-accent="${c}" class="${L.accent === c ? 'on' : ''}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('');
  $('accentPick').value = L.accent;
  $('fsPick').value = L.fs;
  $('fonts').innerHTML = Object.entries(FONTS).map(([f, n]) => `<button data-font="${f}" class="${L.font === f ? 'primary' : ''}" style="font-family:${f}">${n}</button>`).join('');
}
const setLook = (k, v) => { st.look = { ...st.look, [k]: v }; save(); renderLook(); };
$('vLook').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.theme) setLook('theme', b.dataset.theme);
  if (b.dataset.accent) setLook('accent', b.dataset.accent);
  if (b.dataset.font) setLook('font', b.dataset.font);
};
$('accentPick').oninput = e => setLook('accent', e.target.value);
$('fsPick').oninput = e => setLook('fs', +e.target.value);

applyLook(); renderLib(); updateDue();

// Tela acesa enquanto toca áudio (aula de gramática, narração do texto, explicação animada, voz do sistema).
// Celular: ponte DoxieVoz do APK; PC: Electron. No navegador comum não faz nada.
// Quando para, espera 1 min antes de deixar a tela apagar sozinha de novo.
(() => {
  const acorda = window.DoxieVoz?.acordado ? on => DoxieVoz.acordado(on) : window.desktop?.acordado;
  if (!acorda) return;
  const tocando = new Set(); let aceso = false, timer;
  const atualiza = () => {
    const agora = tocando.size > 0 || window.speechSynthesis?.speaking;
    clearTimeout(timer);
    if (agora && !aceso) { aceso = true; acorda(true); }
    else if (!agora && aceso) timer = setTimeout(() => { aceso = false; acorda(false); }, 60000);
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.__doxie) {
      this.__doxie = true;
      this.addEventListener('playing', () => { tocando.add(this); atualiza(); });
      for (const ev of ['pause', 'ended', 'emptied', 'error']) this.addEventListener(ev, () => { tocando.delete(this); atualiza(); });
    }
    return play.apply(this, arguments);
  };
  setInterval(atualiza, 5000); // pega a voz do Android começando e terminando
})();
