// Palavras prontas de cada nível: o vocabulário de todos os textos do nível, cada palavra com as frases (de vários
// textos) onde aparece. No acompanhamento diário, 8 novas por dia entram sozinhas na revisão; a pessoa ainda pode
// estudar qualquer uma na hora, marcar "já sei" ou adicionar palavras dela.
const NOVAS_DIA = 8, PAL = {};
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function palavrasDo(nv) {
  if (PAL[nv]) return PAL[nv];
  const tx = LIB[nv] || [], idx = new Map(), m = new Map();
  // índice palavra -> frases do nível (até 6), para variar a frase do cartão a cada revisão
  for (const t of tx) for (const s of frasesDe(t)) for (const w of new Set(s.toLowerCase().match(/[a-z][a-z'-]*/g) || [])) {
    const l = idx.get(w) || idx.set(w, []).get(w); if (l.length < 6) l.push(s);
  }
  for (const t of tx) for (const [term, meaning] of Object.entries(t.vocab || {})) {
    const k = term.toLowerCase(); if (m.has(k)) continue;
    const re = new RegExp(`\\b${escRe(term)}\\b`, 'i');
    const frases = (/\s/.test(k) ? frasesDe(t) : idx.get(k) || []).filter(s => re.test(s));
    m.set(k, { term, meaning, frases: frases.length ? frases : frasesDe(t).filter(s => re.test(s)).slice(0, 1), src: t.title });
  }
  return PAL[nv] = [...m.values()];
}
const palavraDe = term => palavrasDo(nivelDe()).find(p => p.term.toLowerCase() === term.toLowerCase());
const temCartao = () => new Set(st.cards.map(c => c.term.toLowerCase()));
const estadoPal = (p, tem) => st.words[p.term.toLowerCase()] === 'known' ? 'sei' : tem.has(p.term.toLowerCase()) ? 'apr' : 'nova';
function estudarPal(p, due = Date.now()) {
  st.cards.push({ id: Date.now() + Math.random(), term: p.term, ctx: p.frases[0] || '', kind: 'word', meaning: p.meaning, ctxTr: '', src: p.src, due, ivl: 0, ease: 2.5, reps: 0 });
  st.words[p.term.toLowerCase()] = 'learning';
}
// uma vez por dia, no acompanhamento diário: as próximas palavras do nível entram na revisão de hoje
function pingarPalavras() {
  if (!guiaOn() || st.pingDia === dia()) return;
  const tem = temCartao(), novas = palavrasDo(nivelDe()).filter(p => estadoPal(p, tem) === 'nova').slice(0, NOVAS_DIA);
  novas.forEach(p => estudarPal(p)); st.pingDia = dia(); save(); updateDue();
}
// a cada revisão o cartão mostra outra frase com a mesma palavra
window.variaFrase = c => {
  const p = c.kind === 'word' && palavraDe(c.term); if (!p || p.frases.length < 2) return;
  const s = p.frases[c.reps % p.frases.length]; if (s !== c.ctx) { c.ctx = s; c.ctxTr = ''; }
};
// quanto do vocabulário do nível já está em estudo ou é conhecido (conta para subir de nível)
function vocabNivel(nv) { const ps = palavrasDo(nv), tem = temCartao(); return { vistas: ps.filter(p => estadoPal(p, tem) !== 'nova').length, total: ps.length }; }

// Aba Vocabulário: progresso do nível, adicionar palavra e três listas (estudando, para aprender, já sei)
let VT = 'apr';
const _renderVocab = renderVocab;
renderVocab = function () {
  const nv = nivelDe(), ps = palavrasDo(nv), tem = temCartao(), n = { apr: 0, nova: 0, sei: 0 };
  ps.forEach(p => n[estadoPal(p, tem)]++);
  let top = $('vocabTop'); if (!top) { top = document.createElement('div'); top.id = 'vocabTop'; $('vocabList').before(top); }
  const pct = ps.length ? Math.round((n.apr + n.sei) / ps.length * 100) : 0;
  top.innerHTML = `<div class="vtnivel"><p><b>Palavras do ${nv}:</b> ${n.apr + n.sei} de ${ps.length} já em estudo ou conhecidas.
    ${guiaOn() ? `Todo dia ${NOVAS_DIA} novas entram sozinhas na sua revisão, cada uma numa frase dos textos.` : 'Ligue o acompanhamento diário no Guia para elas entrarem sozinhas na revisão, ou escolha abaixo.'}</p>
    <div class="gpbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Palavras do nível"><i style="width:${pct}%"></i></div></div>
    <form id="vAdd" class="vadd"><input id="vAddT" placeholder="Adicionar palavra ou expressão" aria-label="Palavra ou expressão em inglês" required>
      <input id="vAddM" placeholder="Tradução (opcional)" aria-label="Tradução"><button class="primary">Adicionar</button></form>
    <div class="gpopts" role="tablist" aria-label="Listas">${[['apr', `Estudando (${st.cards.length})`], ['nova', `Para aprender (${n.nova})`], ['sei', `Já sei (${n.sei})`]]
      .map(([k, t]) => `<button role="tab" data-vt="${k}" aria-selected="${VT === k}" class="${VT === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  if (VT === 'apr') return _renderVocab();
  const lista = ps.filter(p => estadoPal(p, tem) === VT);
  $('vocabList').innerHTML = lista.length ? lista.map(p => `<div class="item" style="cursor:default"><div><b>${esc(p.term)}</b> — ${esc(p.meaning)}
    ${p.frases[0] ? `<br><small>${hl(p.frases[0], p.term)}</small>` : ''}</div>
    ${VT === 'nova' ? `<button data-pal="estudar" data-t="${esc(p.term)}">Estudar</button><button data-pal="sei" data-t="${esc(p.term)}">Já sei</button>`
      : `<button data-pal="voltar" data-t="${esc(p.term)}">Estudar de novo</button>`}</div>`).join('')
    : `<p class="muted">${VT === 'nova' ? 'Você já viu todas as palavras do nível!' : 'Nenhuma ainda. Marque “Já sei” nas palavras que você já conhece.'}</p>`;
};
document.getElementById('vVocab').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.vt) { VT = b.dataset.vt; return renderVocab(); }
  const p = b.dataset.pal && palavraDe(b.dataset.t); if (!p) return;
  if (b.dataset.pal === 'sei') st.words[p.term.toLowerCase()] = 'known';
  else estudarPal(p); // estudar agora / estudar de novo: entra na revisão de hoje
  save(); updateDue(); renderVocab();
});
document.getElementById('vVocab').addEventListener('submit', e => {
  e.preventDefault(); const term = $('vAddT').value.trim(); if (!term) return;
  const p = palavraDe(term), fr = p?.frases[0] || '';
  addCard({ term, ctx: fr, kind: /\s/.test(term) && !fr ? 'phrase' : 'word', meaning: $('vAddM').value.trim() || p?.meaning || '', src: 'adicionada por você' });
  if (!/\s/.test(term)) st.words[term.toLowerCase()] = 'learning';
  save(); VT = 'apr'; renderVocab();
});
{ const ps = palavrasDo('B1'); console.assert(!ps.length || ps.every(p => p.term && p.meaning), 'palavras do nível');
  console.assert(!ps.length || ps.filter(p => p.frases.length).length > ps.length * 0.9, 'palavras com frase'); }
pingarPalavras();
const _showPal = show; show = v => { pingarPalavras(); _showPal(v); }; // app aberto de um dia para o outro
