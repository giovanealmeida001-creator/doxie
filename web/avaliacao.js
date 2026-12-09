// Avaliação para subir de nível (aba Guia): 1) autoavaliação com frases "eu consigo..." do nível (inspiradas nos
// descritores do Quadro Europeu, CEFR), 2) teste rápido com as perguntas das aulas de gramática do nível.
// Sobe quando os dois vão bem; se não, mostra as aulas para revisar. Histórico em st.avals.
const CONSIGO = {
  A1: ['Entendo frases bem simples sobre mim, minha família e coisas do dia a dia.', 'Consigo me apresentar: dizer meu nome, de onde sou e o que faço.', 'Consigo ler avisos e textos bem curtos com palavras conhecidas.', 'Consigo fazer e responder perguntas simples, se a pessoa falar devagar.'],
  A2: ['Entendo frases frequentes sobre compras, trabalho, família e lugares perto de mim.', 'Consigo contar minha rotina e o que fiz ontem, com frases simples.', 'Consigo ler textos curtos e achar a informação que procuro.', 'Consigo resolver situações simples de viagem, como pedir comida ou informação.'],
  B1: ['Entendo o principal de conversas e vídeos sobre assuntos conhecidos, quando a fala é clara.', 'Consigo contar uma experiência ou um plano e dar minha opinião com motivos.', 'Consigo ler textos do dia a dia sem traduzir palavra por palavra.', 'Consigo me virar na maioria das situações de uma viagem.'],
  B2: ['Entendo a maior parte de filmes e séries sobre temas conhecidos, com legenda em inglês ou sem legenda.', 'Converso com nativos com naturalidade, sem esforço grande dos dois lados.', 'Consigo ler reportagens e entender o ponto de vista do autor.', 'Consigo defender uma opinião, com vantagens e desvantagens.'],
  C1: ['Entendo falas longas e filmes mesmo quando nem tudo é dito de forma direta.', 'Falo com fluência, quase sem procurar palavras.', 'Leio textos longos e difíceis e percebo diferenças de estilo.', 'Uso o idioma com segurança no trabalho ou nos estudos.'],
  C2: ['Entendo praticamente tudo que ouço ou leio, sem esforço.', 'Consigo resumir o que li e ouvi de fontes diferentes, falando ou escrevendo.', 'Expresso diferenças finas de sentido com precisão.', 'Me comunico com segurança mesmo em assuntos complexos.'],
};
const AV = { fase: null };
const proxNivel = nv => LEVELS[LEVELS.indexOf(nv) + 1];
// Quanto do nível a pessoa já domina: todas as aulas feitas, cada regra acertada em pelo menos 2 revisões espaçadas
// (2 e 5 dias depois), metade dos textos lidos e metade das palavras do nível em estudo ou conhecidas. Só aí o Doxie sugere a avaliação.
function prontidao(nv) {
  const tx = LIB[nv] || [], au = GRAMMAR.filter(l => l.level === nv);
  const lidos = tx.filter(t => st.done[t.id]).length, feitas = au.filter(l => st.done['g:' + l.id]).length;
  const fixadas = au.filter(l => (st.gsr?.[l.id]?.n || 0) >= 2 || st.done['g:' + l.id] && !quizDe(l.id).length).length;
  const vo = vocabNivel(nv);
  return { lidos, textos: tx.length, feitas, fixadas, aulas: au.length, ...vo, pronto: feitas === au.length && fixadas === au.length && lidos >= tx.length / 2 && vo.vistas >= vo.total / 2 };
}
// habilidade de cada frase "eu consigo..." (mesma ordem em todos os níveis), para o plano reforçar o ponto fraco
const HABIL = ['ouvir', 'falar', 'ler', 'falar'];
const REFORCO = { ouvir: 'ouça a narração duas vezes, a segunda sem olhar o texto', falar: 'na conversa, responda com frases completas e conte detalhes', ler: 'leia o texto inteiro antes de tocar nas palavras, e depois releia' };
// Ponto a melhorar (da última avaliação e das regras erradas nas revisões): aparece no plano até a próxima avaliação
function reforco(k) { const h = st.fraco?.habil || []; return h.includes(k) ? REFORCO[k] : ''; }
function cartaoFraco() {
  const nv = nivelDe(), f = st.fraco?.nivel === nv ? st.fraco : null;
  const regras = GRAMMAR.filter(l => l.level === nv && st.gsr?.[l.id]?.erros && st.gsr[l.id].n < 2);
  if (!f?.habil?.length && !regras.length) return '';
  return `<div class="gfraco"><b>🎯 O que estamos reforçando</b>
    ${f?.habil?.length ? `<p>Pela sua avaliação: ${[...new Set(f.habil)].map(h => `<b>${h}</b> (${REFORCO[h]})`).join('; ')}. Isso já está nas matérias de cada dia.</p>` : ''}
    ${regras.length ? `<p>Regras que você errou na revisão e vão voltar mais vezes: ${regras.map(l => `<button data-aula="${l.id}">📘 ${esc(l.title)}</button>`).join(' ')}</p>` : ''}</div>`;
}
function cartaoNivel() {
  const nv = nivelDe(), pr = prontidao(nv), ult = (st.avals || []).filter(a => a.nivel === nv).pop();
  return cartaoFraco() + `<div class="gnivel${pr.pronto ? ' pronto' : ''}"><div><b>Subir de nível</b>
    <p>No ${nv}: ${pr.feitas} de ${pr.aulas} aulas feitas, ${pr.fixadas} de ${pr.aulas} fixadas nas revisões, ${pr.lidos} de ${pr.textos} textos lidos e ${pr.vistas} de ${pr.total} palavras do nível.
    ${pr.pronto ? 'Você aprendeu todo o conteúdo do nível. O Doxie acha que já pode tentar a avaliação.' : 'Quando todas as aulas estiverem feitas e fixadas, e metade dos textos e das palavras vistos, o Doxie avisa que é hora da avaliação. Mas você pode fazer quando quiser, para ver como está.'}
    ${ult ? `<br><small>Última avaliação (${ult.dia.split('-').reverse().join('/')}): teste ${ult.teste}%, autoavaliação ${ult.auto}%.</small>` : ''}</p></div>
    <button class="${pr.pronto ? 'primary' : ''}" data-aval="1">Fazer a avaliação do ${nv}</button></div>`;
}
function perguntas(nv) {
  const qs = GRAMMAR.filter(l => l.level === nv).flatMap(l => l.steps.map(s => s.show).filter(s => s?.k === 'quiz' && Array.isArray(s.opts) && typeof s.ok === 'number').map(q => ({ ...q, aula: l.id })));
  for (let i = qs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [qs[i], qs[j]] = [qs[j], qs[i]]; }
  return qs.slice(0, 10);
}
const tirarMarca = s => esc(String(s)).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/[{}]/g, '');
function avAbre() { AV.fase = 'auto'; AV.nv = nivelDe(); AV.auto = []; AV.qs = perguntas(AV.nv); AV.i = 0; AV.certas = 0; AV.erradas = []; AV.resp = null; AV.salvo = false; AV.planejado = false; avRender(); $('gAval').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function avRender() {
  const el = $('gAval'); el.hidden = !AV.fase; if (!AV.fase) return;
  const nv = AV.nv, fechar = '<button class="gavx" data-av="sair" aria-label="Fechar a avaliação">✕</button>';
  if (AV.fase === 'auto') {
    const fr = CONSIGO[nv], pronto = AV.auto.filter(x => x != null).length === fr.length;
    el.innerHTML = `${fechar}<h2>Avaliação do ${nv}</h2><p class="muted">Parte 1 de 2: seja sincero, ninguém vê isso além de você.</p>
      ${fr.map((f, i) => `<div class="gavq"><p>${f}</p><div class="gpopts" role="group" aria-label="${esc(f)}">${['Ainda não', 'Com ajuda', 'Sim'].map((o, v) => `<button data-auto="${i}:${v}" class="${AV.auto[i] === v ? 'on' : ''}">${o}</button>`).join('')}</div></div>`).join('')}
      <button class="primary" data-av="teste" ${pronto ? '' : 'disabled'}>${AV.qs.length ? 'Continuar para o teste' : 'Ver o resultado'}</button>`;
    return;
  }
  if (AV.fase === 'teste') {
    const q = AV.qs[AV.i], r = AV.resp;
    el.innerHTML = `${fechar}<h2>Avaliação do ${nv}</h2><p class="muted">Parte 2 de 2: pergunta ${AV.i + 1} de ${AV.qs.length}</p>
      <div class="gavq"><p class="gavp">${q.emoji ? q.emoji + ' ' : ''}${tirarMarca(q.q)}</p>
      <div class="gpopts">${q.opts.map((o, k) => `<button data-op="${k}" ${r != null ? 'disabled' : ''} class="${r != null && k === q.ok ? 'certa' : r === k ? 'errada' : ''}">${tirarMarca(o)}</button>`).join('')}</div>
      ${r != null ? `<p>${r === q.ok ? '✓ Certo!' : '✗ A resposta certa é: <b>' + tirarMarca(q.opts[q.ok]) + '</b>'}</p><button class="primary" data-av="prox">${AV.i < AV.qs.length - 1 ? 'Próxima' : 'Ver o resultado'}</button>` : ''}</div>`;
    return;
  }
  // resultado
  const auto = Math.round(AV.auto.reduce((a, b) => a + b, 0) / (CONSIGO[nv].length * 2) * 100);
  const teste = AV.qs.length ? Math.round(AV.certas / AV.qs.length * 100) : 100, prox = proxNivel(nv);
  if (!AV.salvo) { (st.avals ||= []).push({ dia: dia(), nivel: nv, auto, teste }); save(); AV.salvo = true; }
  const passou = teste >= 80 && auto >= 70;
  const revisar = [...new Set(AV.erradas)].map(id => GRAMMAR.find(l => l.id === id)).filter(Boolean);
  const fracas = CONSIGO[nv].filter((_, i) => AV.auto[i] < 2);
  if (!AV.planejado) { // o resultado vira plano: aulas erradas voltam já, regras recomeçam a repetição, habilidade fraca entra nas matérias
    AV.planejado = true;
    st.fraco = passou ? null : { nivel: nv, dia: dia(), habil: CONSIGO[nv].map((_, i) => HABIL[i]).filter((_, i) => AV.auto[i] < 2) };
    if (!passou) { st.revisarAulas = revisar.map(l => l.id); for (const l of revisar) if (st.gsr?.[l.id]) proxGsr(st.gsr[l.id], false); }
    save();
  }
  el.innerHTML = `${fechar}<div class="gavres"><img src="${DX(passou ? 'comemorando' : 'farejando')}" alt=""><div>
    <h2>${passou ? (prox ? `Você está pronto para o ${prox}!` : 'Você domina o C2!') : teste >= 80 ? 'Quase lá!' : 'Ainda não é hora de subir'}</h2>
    <p>Teste: <b>${teste}%</b> de acertos. Autoavaliação: <b>${auto}%</b>.</p>
    ${passou ? '' : teste >= 80 ? `<p>Você foi bem no teste, mas ainda não se sente seguro em:</p><ul>${fracas.map(f => `<li>${f}</li>`).join('')}</ul><p>Continue mais uns dias no ${nv}, focando em ler, ouvir e conversar. Depois tente de novo.</p>`
      : `<p>Para subir, o ideal é acertar 80% ou mais. Reveja estas aulas, e o Doxie vai colocá-las nas matérias dos próximos dias:</p>`}
    ${!passou && st.fraco?.habil.length ? `<p>Nos próximos dias, o plano vai reforçar: <b>${[...new Set(st.fraco.habil)].join(', ')}</b>.</p>` : ''}
    ${!passou && revisar.length ? `<div class="gavrev">${revisar.map(l => `<button data-aula="${l.id}">📘 ${esc(l.title)}</button>`).join('')}</div>` : ''}
    <div class="gavfim">${passou && prox ? `<button class="primary" data-av="subir">Subir para o ${prox}</button><button data-av="sair">Ficar no ${nv} por enquanto</button>` : '<button class="primary" data-av="sair">Voltar ao plano</button>'}</div>
  </div></div>`;
}
$('gAval').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.auto) { const [i, v] = b.dataset.auto.split(':').map(Number); AV.auto[i] = v; return avRender(); }
  if (b.dataset.op) { AV.resp = +b.dataset.op; const q = AV.qs[AV.i]; if (AV.resp === q.ok) AV.certas++; else AV.erradas.push(q.aula); return avRender(); }
  if (b.dataset.aula) { st.glevel = AV.nv; show('vGram'); return openGram(b.dataset.aula); }
  const a = b.dataset.av;
  if (a === 'teste') AV.fase = AV.qs.length ? 'teste' : 'fim';
  if (a === 'prox') { AV.resp = null; if (++AV.i >= AV.qs.length) AV.fase = 'fim'; }
  if (a === 'subir') { st.level = st.glevel = proxNivel(AV.nv); st.revisarAulas = []; save(); AV.fase = null; renderPlano(); renderMeta(); }
  if (a === 'sair') { AV.fase = null; renderPlano(); }
  avRender();
});
$('gPlano').addEventListener('click', e => { if (e.target.closest('[data-aval]')) avAbre(); const au = e.target.closest('.gfraco [data-aula]')?.dataset.aula; if (au) { st.glevel = nivelDe(); show('vGram'); openGram(au); } });
console.assert(LEVELS.every(l => CONSIGO[l]?.length === 4), 'CONSIGO: 4 frases por nível');
renderPlano();
