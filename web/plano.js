// Plano do dia: mede sozinho quanto tempo a pessoa passa em cada tipo de estudo e mostra a meta de cada um.
// Base: as quatro vertentes de Nation (entrada, produção, estudo da língua, fluência), com mais tempo de entrada
// porque quem estuda sozinho tem pouca exposição ao idioma fora do app. Tempo fica em st.tempo[AAAA-MM-DD][tipo] (segundos).
const TIPOS = {
  ler: { n: 'Ler', termo: 'comprehensible input', ir: 'vLib', dica: 'Leia um texto do seu nível, tocando só nas palavras que travam o sentido.' },
  ouvir: { n: 'Ouvir e assistir', termo: 'comprehensible input', ir: () => window.desktop ? 'vSubs' : 'vLib', dica: window.desktop ? 'Assista um vídeo ou filme com legenda em inglês, ou ouça a narração de um texto.' : 'Ouça a narração de um texto acompanhando com os olhos.' },
  falar: { n: 'Falar e escrever', termo: 'output', ir: 'vFalar', modo: 'conversa', dica: 'Converse com o Doxie por voz ou por escrito. Errar faz parte: leia a correção.' },
  fluencia: { n: 'Fluência', termo: 'fluency + shadowing', ir: 'vFalar', modo: 'shadow', dica: 'Repita frases imitando o ritmo, ou releia um texto que você já leu.' },
  foco: { n: 'Estudo da língua', termo: 'spaced repetition + gramática', ir: 'vReview', dica: 'Revise as palavras do dia e veja uma regra de gramática.' },
};
// minutos por dia em cada plano
const PLANOS = {
  20: { ler: 5, ouvir: 5, falar: 4, fluencia: 3, foco: 3 },
  40: { ler: 10, ouvir: 10, falar: 8, fluencia: 6, foco: 6 },
  60: { ler: 15, ouvir: 20, falar: 10, fluencia: 8, foco: 7 },
  90: { ler: 22, ouvir: 28, falar: 15, fluencia: 13, foco: 12 },
  120: { ler: 30, ouvir: 40, falar: 20, fluencia: 15, foco: 15 },
  180: { ler: 45, ouvir: 60, falar: 30, fluencia: 22, foco: 23 },
};
for (const [m, p] of Object.entries(PLANOS)) console.assert(Object.values(p).reduce((a, b) => a + b) === +m, 'plano ' + m);

// O que a pessoa está fazendo agora: {tipo: peso}. Sem mídia tocando, só conta com mexida recente (não conta app esquecido aberto).
let ultimoGesto = Date.now();
for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => ultimoGesto = Date.now(), { passive: true });
function atividade() {
  const v = document.querySelector('.view.on')?.id, ativo = Date.now() - ultimoGesto < 60000;
  const narrando = !player.paused, video = $('vdVideo') && !$('vdVideo').paused;
  if (document.hidden) return {};
  if (v === 'vRead' && cur) { const rel = st.done[cur.t.id]; if (narrando) return ouvirTudo ? { ouvir: 1 } : rel ? { fluencia: 1 } : { ler: 0.5, ouvir: 0.5 }; return ativo ? (rel ? { fluencia: 1 } : { ler: 1 }) : {}; }
  if (v === 'vSubs') return video || LG.on || ativo ? { ouvir: 1 } : {};
  if (v === 'vFalar') return ativo || narrando || MIC.rec?.state === 'recording' || VV.on ? (falarModo === 'shadow' ? { fluencia: 1 } : { falar: 1 }) : {};
  if (['vReview', 'vGram', 'vStart', 'vVocab'].includes(v)) return ativo || !gAudio.paused ? { foco: 1 } : {};
  return {};
}
const PASSO = 5; // segundos
// Lembrete diário (só no PC: o Electron agenda uma tarefa do Windows). Manda a configuração e se já estudou hoje.
let lembAvisou = null;
// PC: Electron (tarefa do Windows); celular: ponte DoxieVoz do APK (alarme + notificação do Android)
const lembApi = window.desktop?.lembrete || (window.DoxieVoz?.lembrete && (l => Promise.resolve(DoxieVoz.lembrete(JSON.stringify(l)))));
function lembSync() {
  if (!lembApi) return;
  // pendente: matérias de hoje ainda não feitas (o lembrete cobra mesmo se a pessoa já estudou um pouco)
  const l = { on: !!st.lemb?.on, hora: st.lemb?.hora || '19:00', dias: seguidos(), min: +(st.plano || 40), dia: dia(), pendente: guiaOn() ? faltam().map(([, n]) => n) : [] };
  if (Object.keys((st.tempo || {})[dia()] || {}).length || (st.hist || {})[dia()]) l.estudou = dia();
  lembApi(l).then(r => String(r).startsWith('erro') && console.warn('lembrete: ' + r));
}
let salvou = Date.now();
setInterval(() => {
  const a = atividade(); if (!Object.keys(a).length) return;
  st.tempo ||= {}; const d = st.tempo[dia()] ||= {};
  for (const [k, w] of Object.entries(a)) d[k] = (d[k] || 0) + PASSO * w;
  const pa = passoAtual(); // avisa o lembrete do PC: hoje já estudou, e o que ainda falta
  if (lembAvisou !== dia() + pa) { lembAvisou = dia() + pa; lembSync(); }
  if (Date.now() - salvou > 30000) { save(); salvou = Date.now(); }
  if ($('vGuia').classList.contains('on')) renderPlano(); else renderPlanoMini();
  renderBanner();
}, PASSO * 1000);
addEventListener('beforeunload', () => save());

const minHoje = k => Math.floor(((st.tempo || {})[dia()]?.[k] || 0) / 60);
const planoAtual = () => PLANOS[st.plano] || PLANOS[40];
const totalHoje = () => Object.keys(TIPOS).reduce((s, k) => s + Math.min(minHoje(k), planoAtual()[k]), 0);
const horasTotal = () => Object.values(st.tempo || {}).reduce((s, d) => s + Object.values(d).reduce((a, b) => a + b, 0), 0) / 3600;

// Ordem do estudo guiado: lembrar (retrieval) → entender (input: ler, depois ouvir as mesmas palavras)
// → usar (output, logo depois do input, para notar o que falta) → automatizar (fluência, com material já conhecido)
const ORDEM = [
  ['foco', 'Aquecer a memória', 'Lembrar o que você viu nos dias anteriores, antes de aprender coisa nova (retrieval practice).'],
  ['ler', 'Ler', 'Um texto novo do seu nível: é a entrada compreensível do dia.'],
  ['ouvir', 'Ouvir e assistir', 'Ouvir inglês logo depois de ler ajuda o ouvido a reconhecer as palavras que você acabou de ver.'],
  ['falar', 'Falar', 'Usar as palavras novas numa conversa: é na hora de falar que você percebe o que falta (output e noticing).'],
  ['fluencia', 'Fluência', 'Repetir frases do seu nível até saírem sem esforço (shadowing).'],
];
const guiaOn = () => st.guia !== false;                     // acompanhamento: ligado por padrão, a pessoa desliga no Guia
const guiaHoje = () => guiaOn() && st.guiaDia === dia();     // estudo guiado começado hoje: mostra a barra em todas as telas
// passo feito: terminou a matéria do dia (aula, texto, conversa...) ou cumpriu o tempo do plano
const passoFeito = k => minHoje(k) >= planoAtual()[k] || !!agenda().feito?.[k];
const pulado = k => !!agenda().pulados?.includes(k);
// passo atual: o primeiro não feito e não pulado; depois deles, volta aos pulados (o dia só fecha com tudo feito)
const passoAtual = () => { const i = ORDEM.findIndex(([k]) => !passoFeito(k) && !pulado(k)); return i >= 0 ? i : ORDEM.findIndex(([k]) => !passoFeito(k)); }; // -1 = plano do dia completo
const faltam = () => ORDEM.filter(([k]) => !passoFeito(k));
// "Não posso agora": o passo fica para depois e o Doxie segue para o próximo; os pulados voltam quando o resto acabar
function pular(k) {
  const a = agenda(); a.pulados ||= []; if (!a.pulados.includes(k)) a.pulados.push(k);
  save(); lembSync(); renderBanner(); if ($('vGuia').classList.contains('on')) renderPlano();
  const prox = ORDEM.find(([x]) => !passoFeito(x) && !pulado(x));
  if (prox) return proximo('Tudo bem, fica para depois', prox[0], null, 'Eu te lembro de voltar nessa matéria antes do fim do dia.');
  proximo('Tudo bem, fica para mais tarde', null, null, null, true);
}
// Matérias do dia: o Doxie escolhe uma vez por dia (e de novo se o nível mudar), para a pessoa não ter que decidir.
const nivelDe = () => LEVELS.includes(st.level) ? st.level : 'B1'; // PDF importado: usa B1 para aulas e conversa
const diaN = () => Math.floor(Date.parse(dia()) / 864e5);
function agenda() {
  const nv = nivelDe(), a = st.agenda;
  if (a?.dia === dia() && a.nivel === nv) return a;
  const lv = LIB[nv] || [], ult = st.last && lv.find(t => t.id === st.last);
  const texto = (ult && !st.done[ult.id] ? ult : lv.find(t => !st.done[t.id])) || lv[diaN() % (lv.length || 1)];
  const aulas = GRAMMAR.filter(l => l.level === nv), nova = aulas.find(l => !st.done['g:' + l.id]);
  const temas = Object.keys(TEMAS).filter(k => k !== 'livre');
  // aulas que a avaliação mandou revisar vêm primeiro, uma por dia
  const rev = aulas.find(l => l.id === st.revisarAulas?.[0]); if (rev) st.revisarAulas.shift();
  st.agenda = { dia: dia(), nivel: nv, texto: texto?.id, gram: (rev || nova || aulas[diaN() % (aulas.length || 1)])?.id, revisaAula: !!rev || !nova, tema: temas[diaN() % temas.length] };
  save(); return st.agenda;
}
// O que estudar em cada passo hoje, em palavras
function materia(k) {
  const a = agenda(), t = a.texto && findText(a.texto), g = GRAMMAR.find(l => l.id === a.gram), n = dueCards().length;
  const aula = g ? `${a.revisaAula ? 'revisar a aula' : 'aula'} “${g.title}”` : '';
  return {
    foco: n ? `Revisar ${n} palavra${n > 1 ? 's' : ''}${aula ? ' e depois ' + aula : ''}` : aula ? aula[0].toUpperCase() + aula.slice(1) : 'Revisar o vocabulário',
    ler: t ? `Texto “${t.title}”${st.done[t.id] ? ' (reler)' : ''}` : 'Um texto da Biblioteca',
    ouvir: t ? `Ouvir a narração de “${t.title}” do começo ao fim${window.desktop ? '. Depois, se quiser, um vídeo na aba Legendas' : ''}` : 'Ouvir a narração de um texto',
    falar: `Conversa: ${TEMAS[a.tema][0]}`,
    fluencia: t ? `Repetir frases do texto “${t.title}”` : 'Repetir frases do seu nível',
  }[k];
}
function irPasso(k, refazer) {
  const a = agenda(), t = a.texto && findText(a.texto);
  if (k === 'foco') { if (dueCards().length && !refazer) return show('vReview'); st.glevel = a.nivel; show('vGram'); return a.gram && openGram(a.gram); }
  if (k === 'ler') { if (!t) return show('vLib'); if (refazer) st.page[t.id] = 0; return openText(t.id); }
  if (k === 'ouvir') { if (!t) return show('vLib'); st.page[t.id] = 0; openText(t.id); $('play').click(); ouvirTudo = true; return; } // narração do texto inteiro, sozinha
  if (k === 'falar' && CV.tema !== a.tema) { CV.tema = a.tema; CV.hist = []; }
  if (k === 'fluencia' && SH.texto !== a.texto) { SH.texto = a.texto; SH.s = null; }
  falarModo = k === 'fluencia' ? 'shadow' : 'conversa'; show('vFalar');
}
function comecaGuiado() { st.guia = true; st.guiaDia = dia(); save(); const i = passoAtual(); if (i >= 0) irPasso(ORDEM[i][0]); renderBanner(); }

// Fim de uma matéria (chamado por app.js, grammar.js e pelos pontos do Doxie): marca o passo como feito
// e, no estudo guiado, entrega na hora a próxima matéria, sem a pessoa ter que procurar.
const META_CONTA = { fala: 6, frase: 5 }; // respostas na conversa e frases bem repetidas que fecham o passo
const FEITO_MSG = { foco: 'Memória aquecida', ler: 'Texto lido', ouvir: 'Narração ouvida', falar: 'Conversa feita', fluencia: 'Frases repetidas' };
function guiaFeito(x, id) {
  const a = agenda(), antes = passoAtual(); a.feito ||= {}; a.conta ||= {};
  if (x === 'revisao' && !dueCards().length) a.feito.revisao = true;
  if (x === 'gram' && (id === a.gram || antes === 0)) a.feito.gram = true;
  if ((x === 'ler' || x === 'ouvir') && (!id || id === a.texto)) a.feito[x] = true;
  if (META_CONTA[x] && (a.conta[x] = (a.conta[x] || 0) + 1) >= META_CONTA[x]) a.feito[x === 'fala' ? 'falar' : 'fluencia'] = true;
  if ((a.feito.revisao || !dueCards().length) && (a.feito.gram || !a.gram)) a.feito.foco = true;
  save(); renderBanner();
  if (!guiaHoje()) return;
  const g = GRAMMAR.find(l => l.id === a.gram);
  if (x === 'revisao' && a.feito.revisao && !a.feito.gram && g) return proximo('✓ Revisão feita!', 'foco', `Aula “${g.title}”`);
  const agora = passoAtual();
  if (agora !== antes && antes >= 0) proximo('✓ ' + FEITO_MSG[ORDEM[antes][0]] + '!', agora < 0 ? null : ORDEM[agora][0]);
  lembSync();
}
// Cartão "próximo passo": o Doxie diz o que vem agora e leva direto para lá
// Sem matéria do dia para fazer agora: oferece adiantar a próxima aula e o próximo texto do nível (os de amanhã)
function adiantar() {
  const a = agenda(), nv = a.nivel;
  const aula = GRAMMAR.find(l => l.level === nv && !st.done['g:' + l.id] && l.id !== a.gram);
  const texto = (LIB[nv] || []).find(t => !st.done[t.id] && t.id !== a.texto);
  return (aula ? `<button data-px="aula" data-id="${aula.id}">📘 Adiantar a aula “${esc(aula.title)}”</button>` : '')
    + (texto ? `<button data-px="texto" data-id="${texto.id}">📖 Ler “${esc(texto.title)}”</button>` : '');
}
function proximo(titulo, k, mat, nota) {
  let el = $('gProx'); if (!el) { el = document.createElement('div'); el.id = 'gProx'; el.className = 'gprox'; document.body.append(el); }
  const i = ORDEM.findIndex(([x]) => x === k), resto = faltam(), fim = !k && !resto.length;
  const aval = fim && typeof prontidao === 'function' && prontidao(nivelDe()).pronto;
  if (k && pulado(k) && !nota) nota = 'Você tinha deixado essa matéria para depois.';
  el.innerHTML = `<div class="gproxbox" role="dialog" aria-modal="true" aria-labelledby="gProxT"><img src="${DX(fim ? 'comemorando' : k ? 'feliz' : 'farejando')}" alt="">
    <div><h2 id="gProxT">${titulo}</h2>
    ${fim ? `<p><b>🎉 Você terminou o plano de hoje!</b> Amanhã eu escolho as próximas matérias.${aval ? ' E você já pode tentar a avaliação para subir de nível.' : ''}</p>`
      : !k ? `<p>Ainda falta hoje: <b>${resto.map(([, n]) => n).join(', ')}</b>. Volte quando puder, eu te lembro.${adiantar() ? ' Enquanto isso, quer adiantar a matéria de amanhã?' : ''}</p>`
      : `<p>Próximo: <b>${i + 1}. ${ORDEM[i][1]}</b></p><p class="gpmat">📌 ${esc(mat || materia(k))}</p><p class="muted">${nota || ORDEM[i][2]}</p>`}
    <div class="gproxbt">${fim ? `<button class="primary" data-px="guia">${aval ? 'Ver a avaliação' : 'Ver o plano'}</button>${agenda().gram ? '<button data-px="refazer">↺ Refazer a aula de hoje</button>' : ''}${adiantar()}<button data-px="x">Fechar</button>`
      : !k ? `${adiantar().replace('<button', '<button class="primary"')}<button data-px="x">Até mais tarde</button><button data-px="guia">Ver o plano</button>`
      : '<button class="primary" data-px="ir">Vamos</button><button data-px="pular">Não posso agora</button>'}</div></div></div>`;
  el.hidden = false; el.querySelector('.primary, button').focus();
  el.onclick = e => {
    const b = e.target.closest('[data-px]')?.dataset.px; if (!b && e.target !== el) return;
    el.hidden = true;
    if (b === 'ir') irPasso(k);
    if (b === 'pular') pular(k);
    if (b === 'refazer') irPasso('foco', true);
    if (b === 'guia') show('vGuia');
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (b === 'aula') { st.glevel = agenda().nivel; show('vGram'); openGram(id); }
    if (b === 'texto') openText(id);
  };
  el.onkeydown = e => { if (e.key === 'Escape') el.hidden = true; };
}
// pontos do Doxie que também fecham matérias: cada cartão revisado e cada fala/frase
const _ponto = ponto; ponto = t => { _ponto(t); if (t === 'revisao') guiaFeito('revisao'); if (t === 'fala') guiaFeito(falarModo === 'shadow' ? 'frase' : 'fala'); };

// Barra do estudo guiado (todas as telas menos o Guia): passo atual, tempo e o botão para o próximo
let passoVisto = null;
// Meta de hoje dentro da aba Falar: quantas respostas (conversa) ou frases (repetir) faltam para seguir para o próximo passo
function renderMetaFalar() {
  const el = $('fMetaG'), k = falarModo === 'shadow' ? 'fluencia' : 'falar', c = k === 'falar' ? 'fala' : 'frase';
  if (!el || !guiaOn() || !$('vFalar').classList.contains('on')) return el && (el.hidden = true);
  const a = agenda(), n = Math.min(a.conta?.[c] || 0, META_CONTA[c]), meta = META_CONTA[c], m = planoAtual()[k], f = Math.min(minHoje(k), m), ok = passoFeito(k);
  const pct = Math.max(n / meta, f / m) * 100;
  el.hidden = false; el.classList.toggle('ok', ok);
  el.innerHTML = `<span>🎯</span><span>${ok ? `<b>Meta de hoje cumprida!</b> Pode continuar praticando, se quiser.`
    : `<b>Meta de hoje:</b> ${k === 'falar' ? `${meta} respostas na conversa` : `${meta} frases repetidas com 80% ou mais`} <small>ou ${m} min de prática, o que vier primeiro</small>`}</span>
    <b>${n}/${meta} · ${f}/${m} min</b>${ok ? '' : `<button class="fpular" data-pular="${k}">Não posso agora</button>`}<div class="gpbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}" aria-label="Meta de hoje"><i style="width:${Math.min(100, pct)}%"></i></div>`;
}
$('fTabs').addEventListener('click', () => setTimeout(renderMetaFalar));
$('fMetaG').addEventListener('click', e => { const k = e.target.closest('[data-pular]')?.dataset.pular; if (k) pular(k); });
// altura real da faixa do Guia (no celular ela quebra em duas linhas): o botão do Doxie e o fim da página ficam acima dela
new ResizeObserver(() => document.body.style.setProperty('--gbh', $('gBanner').offsetHeight + 'px')).observe($('gBanner'));
function renderBanner() {
  renderMetaFalar();
  const b = $('gBanner'), v = document.querySelector('.view.on')?.id;
  const mostra = guiaHoje() && v !== 'vGuia' && !sessionStorage.guiaFechado;
  b.hidden = !mostra; document.body.classList.toggle('com-guia', mostra);
  if (!mostra) return;
  const i = passoAtual();
  if (i < 0) { b.innerHTML = `<span>🎉 <b>Plano de hoje completo!</b> ${typeof prontidao === 'function' && prontidao(nivelDe()).pronto ? 'Você já pode tentar a avaliação de nível, no Guia.' : 'O que você estudar a mais também conta.'}</span><button data-gb="x" aria-label="Fechar">✕</button>`; return; }
  const [k, nome] = ORDEM[i], m = planoAtual()[k], f = minHoje(k);
  const antes = passoVisto, acabou = antes !== null && antes < i && passoFeito(ORDEM[antes][0]); // acabou de concluir um passo
  passoVisto = i;
  const aqui = { foco: ['vReview', 'vGram', 'vStart', 'vVocab'], ler: ['vRead'], ouvir: ['vRead', 'vSubs'], falar: ['vFalar'], fluencia: ['vFalar', 'vRead'] }[k].includes(v)
    && (v !== 'vFalar' || (falarModo === 'shadow') === (k === 'fluencia'));
  b.innerHTML = `<span>${acabou ? `✓ <b>${ORDEM[antes][1]}</b> feito! Próximo: ` : pulado(k) ? 'Ficou faltando: ' : `Passo ${i + 1} de ${ORDEM.length}: `}<b>${nome}</b> <small>${Math.min(f, m)}/${m} min${faltam().length > 1 ? ` · faltam ${faltam().length} matérias hoje` : ''}</small></span>
    ${aqui && !acabou ? '' : `<button data-gb="ir" class="primary">${acabou ? 'Vamos' : 'Ir para esse passo'}</button>`}<button data-gb="pular">Não posso agora</button><button data-gb="x" aria-label="Esconder a barra">✕</button>`;
}
$('gBanner').onclick = e => { const a = e.target.closest('[data-gb]')?.dataset.gb; if (a === 'ir') { const i = passoAtual(); if (i >= 0) irPasso(ORDEM[i][0]); renderBanner(); } if (a === 'pular') { const i = passoAtual(); if (i >= 0) pular(ORDEM[i][0]); } if (a === 'x') { sessionStorage.guiaFechado = 1; renderBanner(); } };
// troca de tela: atualiza a barra (show é a função de navegação do app.js)
const _show = show; show = v => { _show(v); if (v === 'vGuia') { renderPlano(); renderMeta(); } if (v === 'vLib') renderPlanoMini(); renderBanner(); };

function renderPlano() {
  const box = $('gPlano'); if (!box) return;
  const p = planoAtual(), meta = Object.values(p).reduce((a, b) => a + b), feito = totalHoje(), atual = passoAtual();
  box.innerHTML = `<div class="gphead"><h2>Seu plano de hoje</h2><span>${ORDEM.length - faltam().length} de ${ORDEM.length} matérias · ${feito} de ${meta} min</span></div>
    <p class="muted gpsoma">${ORDEM.map(([k]) => p[k]).join(' + ')} = ${meta} min por dia. Cada matéria termina quando você conclui a atividade ou quando o tempo dela acaba, o que vier primeiro.</p>
    <label class="gptoggle"><input type="checkbox" id="gOn" ${guiaOn() ? 'checked' : ''}> Acompanhamento diário: o Doxie escolhe as matérias de cada dia e guia você passo a passo</label>
    <div class="gpopts" role="group" aria-label="Seu nível"><span>Seu nível:</span>${LEVELS.map(l => `<button data-nivel="${l}" class="${l === st.level ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="gpopts" role="group" aria-label="Tempo por dia"><span>Tempo por dia:</span>${Object.keys(PLANOS).map(m => `<button data-plano="${m}" class="${+m === +(st.plano || 40) ? 'on' : ''}">${m < 60 ? m + ' min' : m === 60 ? '1 h' : (m / 60 + ' h').replace('.', ',')}</button>`).join('')}</div>
    ${lembApi ? `<label class="gptoggle"><input type="checkbox" id="gLemb" ${st.lemb?.on ? 'checked' : ''}> Me lembrar todo dia às <input type="time" id="gHora" value="${st.lemb?.hora || '19:00'}"> se eu ainda não tiver estudado</label>` : ''}
    ${guiaOn() ? `<button class="primary gpgo" data-gb2="go">${atual < 0 ? 'Plano de hoje completo ✓ Estudar mais' : feito ? 'Continuar o estudo guiado' : 'Começar o estudo guiado'}</button>` : ''}
    ${ORDEM.map(([k, nome, porque], n) => { const t = TIPOS[k], f = minHoje(k), m = p[k], ok = passoFeito(k);
      return `<div class="gpitem${ok ? ' ok' : ''}${guiaOn() && n === atual ? ' agora' : ''}"><div><b>${guiaOn() ? (n + 1) + '. ' : ''}${nome}</b> <small>${t.termo}</small>${guiaOn() ? `<p class="gpmat">📌 Hoje: ${esc(materia(k))}</p>` : ''}<p>${ok ? 'Feito hoje. Mais tempo aqui também conta.' : guiaOn() && pulado(k) ? '⏸ Você deixou para depois. Ainda dá tempo hoje.' : guiaOn() ? porque : t.dica}</p></div>
        <div class="gpbar" role="progressbar" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${ok ? m : Math.min(f, m)}" aria-label="${nome}"><i style="width:${ok ? 100 : Math.min(100, f / m * 100)}%"></i></div>
        <span class="gpmin">${ok ? `✓ feito <small>${f} min</small>` : `${Math.min(f, 999)}/${m} min`}</span><button class="gir" data-passo="${k}" ${ok ? 'data-refazer="1" title="Fazer de novo a matéria de hoje"' : ''}>${ok ? '↺ Refazer' : 'Fazer agora'}</button></div>`; }).join('')}
    ${typeof cartaoNivel === 'function' ? cartaoNivel() : ''}
    <p class="muted">O app mede o tempo sozinho enquanto você usa cada parte. Total estudado no Doxie: <b>${horasTotal().toFixed(1).replace('.', ',')} h</b>.</p>`;
}
function renderPlanoMini() {
  const el = $('planoMini'); if (!el || !$('vLib').classList.contains('on')) return;
  if (!guiaOn()) return el.innerHTML = '';
  const meta = Object.values(planoAtual()).reduce((a, b) => a + b), feito = totalHoje(), i = passoAtual();
  el.innerHTML = `<button class="gpmini">Plano de hoje: <b>${feito} de ${meta} min</b>${i < 0 ? ' ✓' : ''} <span>${i < 0 ? 'Ver o plano' : feito ? 'Continuar: ' + ORDEM[i][1] : 'Começar o estudo guiado'}</span></button>`;
}
$('planoMini').onclick = () => passoAtual() < 0 ? (show('vGuia'), renderPlano()) : comecaGuiado();
$('gPlano').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.plano) { st.plano = +b.dataset.plano; save(); renderPlano(); lembSync(); }
  if (b.dataset.nivel) { st.level = st.glevel = b.dataset.nivel; save(); renderPlano(); }
  if (b.dataset.passo) { e.stopPropagation(); if (guiaOn()) { st.guiaDia = dia(); save(); } irPasso(b.dataset.passo, !!b.dataset.refazer); }
  if (b.dataset.gb2) comecaGuiado();
});
$('gPlano').addEventListener('change', e => {
  if (e.target.id === 'gLemb' || e.target.id === 'gHora') { st.lemb = { on: $('gLemb').checked, hora: $('gHora').value || '19:00' }; save(); lembSync(); } if (e.target.id === 'gOn') { st.guia = e.target.checked; if (!st.guia) st.guiaDia = null; save(); renderPlano(); renderBanner(); } });
document.querySelector('nav.tabs [data-v="vGuia"]').addEventListener('click', renderPlano);
document.querySelector('nav.tabs [data-v="vLib"]').addEventListener('click', () => setTimeout(renderPlanoMini));
// quem já estudou antes abre o app direto no que fazer hoje; a explicação do método desce para depois do plano
if (Object.keys(st.tempo || {}).length || Object.keys(st.hist || {}).length) $('dxMeta').after($('gPlano'), $('gAval'));
renderPlano(); renderPlanoMini(); renderBanner(); lembSync(); // o app abre no Guia
