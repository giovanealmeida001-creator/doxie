// ---------- Doxie: mascote que reage, mede a meta do dia, dá conquistas e abre o app ----------
// Imagens em mascote/poses/<pose>.webp (gravura dourada no azul). Pontos do dia ficam em st.hist[AAAA-MM-DD].
const DX = p => `mascote/poses/${p}.webp`;
const META = 20; // pontos por dia
const PESO = { busca: 1, salva: 1, revisao: 1, certo: 1, pagina: 2, licao: 5, texto: 5, fala: 2 };
const dia = (d = new Date()) => d.toISOString().slice(0, 10);
const cont = () => (st.cont ||= { farejadas: 0, revisoes: 0 });

// dias seguidos com algum estudo, terminando hoje ou ontem
function seguidos(hist = st.hist || {}, hoje = dia()) {
  let n = 0, d = new Date(hoje);
  if (!hist[hoje]) d.setDate(d.getDate() - 1);
  while (hist[dia(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
console.assert(seguidos({ '2026-01-03': 1, '2026-01-02': 4, '2025-12-31': 1 }, '2026-01-03') === 2, 'seguidos hoje');
console.assert(seguidos({ '2026-01-02': 1 }, '2026-01-03') === 1 && seguidos({}, '2026-01-03') === 0, 'seguidos ontem/vazio');
// dias seguidos em que a meta foi batida
const seguidosMeta = (hist = st.hist || {}, hoje = dia()) => seguidos(Object.fromEntries(Object.entries(hist).filter(([, v]) => v >= META)), hoje);
console.assert(seguidosMeta({ '2026-01-03': 20, '2026-01-02': 25, '2026-01-01': 3 }, '2026-01-03') === 2, 'seguidosMeta');

const CONQ = [
  { id: 'fare1', pose: 'farejando', t: 'Primeira farejada', d: 'Tocou na primeira palavra para traduzir.', ok: c => c.farejadas >= 1 },
  { id: 'fare100', pose: 'farejando', t: '100 palavras farejadas', d: 'Traduziu 100 palavras.', ok: c => c.farejadas >= 100 },
  { id: 'lido1', pose: 'lendo', t: 'Primeiro texto lido', d: 'Leu um texto até o fim.', ok: c => c.lidos >= 1 },
  { id: 'lido10', pose: 'lendo', t: '10 textos lidos', d: 'Leu 10 textos até o fim.', ok: c => c.lidos >= 10 },
  { id: 'rev50', pose: 'procurando', t: '50 revisões', d: 'Revisou 50 cartões.', ok: c => c.revisoes >= 50 },
  { id: 'lic10', pose: 'brincando', t: '10 lições', d: 'Completou 10 lições do jogo.', ok: c => c.licoes >= 10 },
  { id: 'meta', pose: 'comemorando', t: 'Meta do dia', d: `Fez ${META} pontos num dia.`, ok: c => c.melhor >= META },
  { id: 'dias7', pose: 'correndo', t: '7 dias seguidos', d: 'Estudou 7 dias sem parar.', ok: c => c.dias >= 7 },
];
const numeros = () => ({ ...cont(), lidos: Object.keys(st.done).length, licoes: Object.keys(st.passos?.stars || {}).length,
  melhor: Math.max(0, ...Object.values(st.hist || {})), dias: seguidos() });

// Confere conquistas; na primeira vez marca as antigas sem festa (para não soltar várias de uma vez)
function confere(festa = true) {
  const n = numeros(), novas = CONQ.filter(c => !st.conq?.[c.id] && c.ok(n));
  st.conq ||= {};
  novas.forEach(c => st.conq[c.id] = dia());
  if (novas.length) save();
  if (festa && novas.length) comemora(novas[0]);
}

// Chame a cada ação de estudo: soma pontos do dia e confere conquistas
function ponto(tipo) {
  st.hist ||= {};
  const h = dia(), antes = st.hist[h] || 0; st.hist[h] = antes + (PESO[tipo] || 1);
  if (tipo === 'busca') cont().farejadas++;
  if (tipo === 'revisao') cont().revisoes++;
  save(); confere();
  if (antes < META && st.hist[h] >= META) reage(true, 'comemorando'); // pegou o osso: Doxie pula no canto, em qualquer tela
  if ($('vGuia').classList.contains('on')) renderMeta();
}

// Doxie pequeno que aparece no canto: feliz quando acerta, confuso quando erra
function reage(ok, pose) {
  let el = $('dxToast');
  if (!el) { el = document.createElement('img'); el.id = 'dxToast'; el.alt = ''; document.body.append(el); }
  el.src = DX(pose || (ok ? 'feliz' : 'confuso'));
  el.classList.toggle('grande', pose === 'comemorando');
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}

function comemora(c) {
  const el = document.createElement('div');
  el.className = 'dxfesta'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Conquista');
  el.innerHTML = `<div><img src="${DX(c.pose === 'comemorando' ? 'comemorando' : c.pose)}" alt=""><small>Nova conquista</small><b>${c.t}</b><p>${c.d}</p><button class="primary">Oba!</button></div>`;
  el.onclick = e => { if (e.target === el || e.target.tagName === 'BUTTON') el.remove(); };
  document.body.append(el); el.querySelector('button').focus();
}

// Barra da meta do dia (o Doxie anda até o osso) + conquistas, no topo da Biblioteca.
// Anima a partir de onde ele estava da última vez; ao chegar no osso, pega com a boca, pula e solta pegadas.
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
function renderMeta() {
  const box = $('dxMeta'); if (!box) return;
  const hoje = (st.hist || {})[dia()] || 0, dias = seguidos(), vazio = !Object.keys(st.hist || {}).length;
  const pct = Math.min(100, Math.round(hoje / META * 100));
  const dm = seguidosMeta();
  const msg = hoje >= META ? `Meta batida! O Doxie pegou o osso.${dm > 1 ? ` 🔥 ${dm} dias seguidos batendo a meta.` : ''}`
    : hoje ? `Faltam ${META - hoje} pontos para a meta de hoje.`
    : vazio ? 'Leia, toque em palavras ou jogue para o Doxie andar até o osso.' : 'O Doxie dormiu esperando você. Estude um pouco para acordá-lo.';
  const dorme = !hoje && !vazio;
  const ult = sessionStorage.dxPct === undefined ? pct : Math.min(+sessionStorage.dxPct, pct);
  const chega = pct === 100 && ult < 100 && !calmo.matches;
  sessionStorage.dxPct = pct;
  box.innerHTML = `<div class="dxbar${dorme ? ' dorme' : ''}${pct === 100 && !chega ? ' cheio' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${META}" aria-valuenow="${hoje}" aria-label="Meta do dia">
      ${dorme ? `<img class="dxsono" src="${DX('dormindo')}" alt="Doxie dormindo">`
        : `<span class="dxanda" style="--p:${calmo.matches ? pct : ult}"><i class="dxrastro"></i><img src="${DX(pct === 100 && !chega ? 'osso' : 'lado')}" alt=""></span>`}
    </div>
    <p class="dxmsg"><b>${hoje}/${META}</b> ${msg}${dias > 1 && hoje < META ? ` · 🔥 ${dias} dias seguidos` : ''}</p>
    <div class="dxconq">${CONQ.map(c => `<span class="${st.conq?.[c.id] ? 'on' : ''}" title="${c.t}: ${c.d}"><img src="${DX(c.pose)}" alt=""><small>${c.t}</small></span>`).join('')}</div>`;
  const anda = box.querySelector('.dxanda');
  if (!anda || ult === pct || calmo.matches) return;
  // dois quadros: o navegador desenha onde ele estava e só então anima até o novo ponto
  requestAnimationFrame(() => requestAnimationFrame(() => {
    anda.classList.add('andando'); anda.style.setProperty('--p', pct);
    anda.querySelector('img').addEventListener('transitionend', () => { anda.classList.remove('andando'); if (chega) pegaOsso(box); }, { once: true });
  }));
}
function pegaOsso(box) {
  const bar = box.querySelector('.dxbar'), img = box.querySelector('.dxanda img');
  bar.classList.add('pegou'); // o osso voa para a boca
  setTimeout(() => {
    img.src = DX('osso'); bar.classList.add('cheio'); img.classList.add('pula');
    const r = img.getBoundingClientRect(), b = box.getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
      const c = document.createElement('i');
      c.className = 'dxconf'; c.textContent = i % 3 ? '🐾' : '🦴';
      c.style.cssText = `left:${r.left - b.left + r.width * 0.7}px;top:${r.top - b.top + r.height * 0.3}px;--x:${(Math.random() - 0.5) * 260}px;--y:${-30 - Math.random() * 70}px;--r:${(Math.random() - 0.5) * 540}deg;animation-delay:${i * 30}ms`;
      box.append(c); setTimeout(() => c.remove(), 1600);
    }
  }, 450);
}

// Tela de abertura: gravura dourada + frase do dia, uma vez por sessão
const FRASES = [
  ['Little by little, one travels far.', 'Pouco a pouco se vai longe.'],
  ['Every word you learn opens a door.', 'Cada palavra que você aprende abre uma porta.'],
  ['Practice makes progress.', 'A prática traz progresso.'],
  ['Learn a little every day.', 'Aprenda um pouco todo dia.'],
  ['Mistakes are proof that you are trying.', 'Erros são a prova de que você está tentando.'],
  ['Small steps every day.', 'Pequenos passos todos os dias.'],
  ['Curiosity is the best teacher.', 'A curiosidade é a melhor professora.'],
  ['Keep sniffing out new words!', 'Continue farejando palavras novas!'],
];
function abertura() {
  if (sessionStorage.dxAbriu) return;
  sessionStorage.dxAbriu = 1;
  const [en, pt] = FRASES[Math.floor(Date.now() / 864e5) % FRASES.length];
  const el = document.createElement('div');
  el.id = 'dxSplash';
  el.innerHTML = `<img src="${DX('abertura')}" alt=""><h1>Doxie</h1><p lang="en">${en}</p><small>${pt}</small>`;
  const sai = () => { el.classList.add('sai'); setTimeout(() => el.remove(), 400); };
  el.onclick = sai; setTimeout(sai, 2400);
  document.body.append(el);
}

confere(!!st.conq);
renderMeta();
abertura();
