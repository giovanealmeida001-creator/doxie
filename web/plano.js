// Plano do dia: mede sozinho quanto tempo a pessoa passa em cada tipo de estudo e mostra a meta de cada um.
// Base: as quatro vertentes de Nation (entrada, produção, estudo da língua, fluência), com mais tempo de entrada
// porque quem estuda sozinho tem pouca exposição ao idioma fora do app. Tempo fica em st.tempo[AAAA-MM-DD][tipo] (segundos).
const TIPOS = {
  ler: { n: 'Ler', termo: 'comprehensible input', ir: 'vLib', dica: 'Leia um texto do seu nível, tocando só nas palavras que travam o sentido.' },
  ouvir: { n: 'Ouvir', termo: 'comprehensible input', ir: () => 'vLib', dica: 'Ouça a narração de um texto acompanhando com os olhos.' },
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
  const narrando = !player.paused;
  if (document.hidden) return {};
  if (v === 'vRead' && cur && guiaOn() && ![st.agenda?.texto, st.agenda?.flu].includes(cur.t.id)) return narrando || ativo ? { extra: 1 } : {};
  if (v === 'vRead' && cur) { const rel = st.done[cur.t.id]; if (narrando) return ouvirTudo ? { ouvir: 1 } : rel ? { fluencia: 1 } : { ler: 0.5, ouvir: 0.5 }; return ativo ? (rel ? { fluencia: 1 } : { ler: 1 }) : {}; }
  // vídeos com legenda (aba Legendas, PC) e textos fora do plano do dia: horas extracurriculares, à parte das metas
  if (v === 'vSubs') return $('vdVideo') && !$('vdVideo').paused || LG.on || ativo ? { extra: 1 } : {};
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
  if (!a.extra && st.tempoNivel) st.tempoNivel[nivelDe()] = (st.tempoNivel[nivelDe()] || 0) + PASSO; // horas de cada nível
  const pa = passoAtual(); // avisa o lembrete do PC: hoje já estudou, e o que ainda falta
  if (lembAvisou !== dia() + pa) { lembAvisou = dia() + pa; lembSync(); }
  if (Date.now() - salvou > 30000) { save(); salvou = Date.now(); }
  if ($('vGuia').classList.contains('on')) renderPlano(); else renderPlanoMini();
  renderBanner();
}, PASSO * 1000);
addEventListener('beforeunload', () => save());

// Timer e cronômetro comuns no topo (como o do Google), para quem quiser controlar o próprio tempo.
// O tempo de estudo do plano continua sendo contado sozinho, à parte disto.
const RL = { modo: 'timer', dur: 300, fim: 0, resta: 300, ini: 0, acum: 0, roda: false, tique: 0, tocou: false };
const fmtRel = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60, p = n => String(n).padStart(2, '0');
  return (h ? h + ':' + p(m) : p(m)) + ':' + p(x); };
console.assert(fmtRel(0) === '00:00' && fmtRel(90) === '01:30' && fmtRel(3725) === '1:02:05', 'fmtRel');
// '25' = 25 min, '1:30' = 1 min 30 s, '1:00:00' = 1 hora
const rlLe = t => { const p = String(t).trim().split(/[:.,h ]+/).filter(Boolean).map(Number); if (!p.length || p.some(isNaN)) return null;
  return p.length === 1 ? p[0] * 60 : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 3600 + p[1] * 60 + p[2]; };
console.assert(rlLe('25') === 1500 && rlLe('1:30') === 90 && rlLe('1:00:00') === 3600 && rlLe('x') === null, 'rlLe');
const rlSeg = () => RL.modo === 'timer' ? (RL.roda ? (RL.fim - Date.now()) / 1000 : RL.resta) : (RL.acum + (RL.roda ? Date.now() - RL.ini : 0)) / 1000;
function rlBip() { try { const c = new AudioContext(); for (let i = 0; i < 3; i++) { const o = c.createOscillator(), g = c.createGain();
  o.frequency.value = 880; g.gain.setValueAtTime(.25, c.currentTime + i * .45); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + i * .45 + .35);
  o.connect(g).connect(c.destination); o.start(c.currentTime + i * .45); o.stop(c.currentTime + i * .45 + .4); } setTimeout(() => c.close(), 2000); } catch {} }
function rlPara() { if (RL.modo === 'timer') RL.resta = Math.max(0, rlSeg()); else RL.acum += Date.now() - RL.ini; RL.roda = false; clearInterval(RL.tique); }
function rlDesenha() {
  let s = rlSeg();
  if (RL.modo === 'timer' && RL.roda && s <= 0) { rlPara(); RL.resta = 0; RL.tocou = true; rlBip(); s = 0; }
  const txt = RL.modo === 'timer' ? fmtRel(Math.ceil(s)) : fmtRel(Math.floor(s));
  const el = $('relogio'), pn = $('rlPainel');
  el.innerHTML = RL.roda || RL.tocou || (RL.modo === 'timer' ? RL.resta !== RL.dur : RL.acum) ? `⏱ <b>${txt}</b>` : '⏱';
  el.classList.toggle('pausa', RL.tocou);
  el.setAttribute('aria-label', 'Timer e cronômetro' + (RL.roda ? ', ' + txt : ''));
  if (!pn) return;
  const num = pn.querySelector('.rlNum'); num.readOnly = RL.roda || RL.modo !== 'timer'; if (document.activeElement !== num) num.value = txt;
  pn.querySelector('.rlPlay').textContent = RL.roda ? '❚❚' : '▶';
  pn.querySelector('.rlPlay').setAttribute('aria-label', RL.roda ? 'Pausar' : 'Começar');
  pn.querySelectorAll('[data-modo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.modo === RL.modo));
  pn.querySelector('.rlMais').hidden = RL.modo !== 'timer';
}
function rlAbre() {
  let pn = $('rlPainel'); if (pn) { pn.remove(); return; }
  RL.tocou = false;
  pn = document.createElement('div'); pn.id = 'rlPainel'; pn.className = 'rlPainel'; pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-label', 'Timer e cronômetro');
  pn.innerHTML = `<div class="rlModos"><button data-modo="timer">Timer</button><button data-modo="crono">Cronômetro</button></div>
    <input class="rlNum" inputmode="numeric" autocomplete="off" aria-label="Tempo do timer: digite os minutos, ou minutos:segundos" title="Toque e digite o tempo (ex.: 25 ou 1:30)">
    <div class="rlMais">${Object.keys(PLANOS).map(m => `<button data-min="${m}">${m < 60 ? m + ' min' : m === '60' ? '1 h' : (m / 60 + ' h').replace('.', ',')}</button>`).join('')}</div>
    <div class="rlBotoes"><button class="rlPlay primary"></button><button class="rlZera" aria-label="Zerar">↺</button></div>
    <p class="rlLegenda">Caso queira fazer um controle do seu tempo</p>`;
  document.body.append(pn);
  const num = pn.querySelector('.rlNum');
  num.onfocus = () => { if (!num.readOnly) num.select(); };
  num.onchange = () => { const v = rlLe(num.value); if (v > 0) { RL.resta = RL.dur = Math.min(v, 99 * 3600); RL.tocou = false; } num.blur(); rlDesenha(); };
  num.onkeydown = e => { if (e.key === 'Enter') num.onchange(); };
  pn.onclick = e => { const b = e.target.closest('button'); if (!b) return; RL.tocou = false;
    if (b.dataset.modo && b.dataset.modo !== RL.modo) { if (RL.roda) rlPara(); RL.modo = b.dataset.modo; }
    if (b.dataset.min) { if (RL.roda) rlPara(); RL.resta = RL.dur = b.dataset.min * 60; }
    if (b.classList.contains('rlPlay')) {
      if (RL.roda) rlPara();
      else if (RL.modo === 'crono' || RL.resta > 0) { RL.roda = true; if (RL.modo === 'timer') RL.fim = Date.now() + RL.resta * 1000; else RL.ini = Date.now(); RL.tique = setInterval(rlDesenha, 250); }
    }
    if (b.classList.contains('rlZera')) { if (RL.roda) rlPara(); if (RL.modo === 'timer') RL.resta = RL.dur; else RL.acum = 0; }
    rlDesenha(); };
  rlDesenha();
}
{ const el = document.createElement('button'); el.id = 'relogio'; el.className = 'relogio'; el.title = 'Timer e cronômetro'; el.onclick = rlAbre; document.body.append(el);
  addEventListener('pointerdown', e => { const pn = $('rlPainel'); if (pn && !pn.contains(e.target) && !el.contains(e.target)) pn.remove(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') $('rlPainel')?.remove(); });
  rlDesenha(); }

const minHoje = k => Math.floor(((st.tempo || {})[dia()]?.[k] || 0) / 60);
const planoAtual = () => PLANOS[st.plano] || PLANOS[40];
const totalHoje = () => Object.keys(TIPOS).reduce((s, k) => s + Math.min(minHoje(k), planoAtual()[k]), 0);
// Dedicação: só o tempo de estudo de verdade (app em uso, narração ou microfone ligados), por habilidade
const fmtH = seg => seg < 3600 ? Math.round(seg / 60) + ' min' : (seg / 3600).toFixed(1).replace('.', ',') + ' h';
// horas de estudo guiado por nível (referência das estimativas usadas para o Quadro Europeu, CEFR); quem decide a
// subida continua sendo a avaliação, as horas mostram se o ritmo está de acordo
const HORAS_NIVEL = { A1: 100, A2: 100, B1: 200, B2: 200, C1: 200, C2: 200 };
function periodos(tp, hoje = dia()) {
  const seg = new Date(hoje + 'T12:00'); seg.setDate(seg.getDate() - (seg.getDay() + 6) % 7); // segunda-feira desta semana
  const ini = seg.toISOString().slice(0, 10), r = { hoje: [0, 0], semana: [0, 0], mes: [0, 0], ano: [0, 0], total: [0, 0], d30: 0 };
  for (const [d, m] of Object.entries(tp)) for (const [k, v] of Object.entries(m)) {
    const c = k === 'extra' ? 1 : 0, em = { hoje: d === hoje, semana: d >= ini && d <= hoje, mes: d.slice(0, 7) === hoje.slice(0, 7), ano: d.slice(0, 4) === hoje.slice(0, 4), total: true };
    for (const p in em) if (em[p]) r[p][c] += v;
    if (!c && Date.parse(hoje) - Date.parse(d) < 30 * 864e5) r.d30 += v;
  }
  return r;
}
{ const p = periodos({ '2026-12-07': { ler: 60 }, '2026-12-06': { ler: 30, extra: 10 }, '2026-11-30': { ouvir: 5 } }, '2026-12-08');
  console.assert(p.semana[0] === 60 && p.mes[0] === 90 && p.mes[1] === 10 && p.total[0] === 95 && p.hoje[0] === 0, 'periodos'); }
function dedicacao() {
  const tp = st.tempo || {}, por = {}, nv = nivelDe(), meta = +(st.plano || 40), p = periodos(tp);
  for (const m of Object.values(tp)) for (const [k, v] of Object.entries(m)) por[k] = (por[k] || 0) + v;
  const tot = p.total[0], ds = seguidos();
  if (!st.tempoNivel) { st.tempoNivel = tot ? { [nv]: tot } : {}; save(); } // tempo de antes disto fica no nível atual
  const hn = (st.tempoNivel[nv] || 0) / 3600, alvo = HORAS_NIVEL[nv] || 200, falta = Math.max(0, alvo - hn);
  // ritmo: média dos últimos 30 dias (ou desde o primeiro dia de estudo, para quem começou agora)
  const dias = Math.min(30, Math.floor((Date.parse(dia()) - Date.parse(Object.keys(tp).sort()[0] || dia())) / 864e5) + 1), ritmo = p.d30 / dias / 60;
  const meses = m => { const d = falta * 60 / m; return d < 45 ? Math.ceil(d) + ' dias' : d < 730 ? Math.round(d / 30) + ' meses' : Math.round(d / 365) + ' anos'; };
  const nomes = { ouvir: 'Ouvir', ler: 'Ler', falar: 'Falar', fluencia: 'Fluência', foco: 'Revisão e aulas' };
  const linha = (n, [e, x], m) => `<tr><th>${n}</th><td><b>${fmtH(e)}</b>${m ? ` <small>de ${fmtH(m * 60)}</small>` : ''}</td><td>${x ? '+ ' + fmtH(x) : ''}</td></tr>`;
  return `<div class="gdedic"><b>Sua dedicação</b>${ds ? ` <small>${ds} dia${ds > 1 ? 's' : ''} seguido${ds > 1 ? 's' : ''}</small>` : ''}
    <table><thead><tr><td></td><th>Estudo do plano</th><th>Extracurricular</th></tr></thead><tbody>
    ${linha('Hoje', p.hoje, meta)}${linha('Esta semana', p.semana, meta * 7)}${linha('Este mês', p.mes)}${linha('Este ano', p.ano)}${linha('Total', p.total)}</tbody></table>
    <p><b>No ${nv}:</b> ${fmtH(hn * 3600)} de cerca de ${alvo} h de estudo recomendadas para o nível.</p>
    <span class="gpbar" role="progressbar" aria-valuemin="0" aria-valuemax="${alvo}" aria-valuenow="${Math.round(hn)}" aria-label="Horas no nível"><i style="width:${Math.min(100, hn / alvo * 100)}%"></i></span>
    <p>${!falta ? 'Você já cumpriu as horas do nível. Agora é fixar o conteúdo e fazer a avaliação.'
      : `${ritmo >= 1 ? `No seu ritmo ${dias < 30 ? 'até agora' : 'dos últimos 30 dias'} (~${Math.round(ritmo)} min por dia), faltam uns <b>${meses(ritmo)}</b>. ` : ''}Cumprindo a meta de ${meta} min por dia, faltam uns <b>${meses(meta)}</b>.`}</p>
    ${tot ? `<ul>${Object.entries(nomes).map(([k, n]) => `<li><span>${n}</span><span class="gpbar"><i style="width:${Math.round((por[k] || 0) / tot * 100)}%"></i></span><small>${fmtH(por[k] || 0)}</small></li>`).join('')}</ul>` : ''}
    <p class="muted">Conta só o tempo estudando de verdade: app aberto e parado não entra. Extracurricular são os vídeos com legenda e os textos fora do plano; não contam nas metas do dia nem nas horas do nível.</p></div>`;
}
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
// planos longos são várias rodadas do ciclo de 40 min, cada uma com texto, aula e conversa novos
// (antes o plano de 2 h acabava em 30 min: a atividade de cada matéria era do mesmo tamanho em qualquer plano)
const rodadas = () => Math.max(1, Math.round((+st.plano || 40) / 40));
const minRodada = k => Math.max(0, minHoje(k) - (agenda().base?.[k] || 0));
const passoFeito = k => minRodada(k) >= planoAtual()[k] / rodadas() || !!agenda().feito?.[k];
const temRodada = () => passoAtual() < 0 && (agenda().rodada || 1) < rodadas();
function novaRodada() {
  const a = agenda(), base = Object.fromEntries(Object.keys(TIPOS).map(k => [k, minHoje(k)]));
  st.agenda = null; const n = agenda(); // texto e aula já feitos saem da escolha: vem o próximo da trilha
  Object.assign(n, { rodada: (a.rodada || 1) + 1, base, flu: st.done[a.texto] ? a.texto : a.flu });
  // a cada 3 rodadas, releitura: um texto já lido volta (ouvir e repetir de novo fixa mais e poupa textos inéditos)
  const lidos = n.rodada % 3 === 0 ? (LIB[n.nivel] || []).filter(t => st.done[t.id] && ![a.texto, n.flu].includes(t.id)) : [];
  if (lidos.length) { n.texto = lidos[(diaN() + n.rodada) % lidos.length].id; n.releitura = true; temaTexto(n); }
  if (n.tema === a.tema && n.tema !== 'texto') { const ts = Object.keys(TEMAS).filter(k => k !== 'livre' && k !== 'texto'); n.tema = ts[(ts.indexOf(a.tema) + 1) % ts.length]; }
  save(); renderBanner();
}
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
// O dia gira em torno do texto: a aula de gramática é a que tem exemplos nele, a conversa é sobre ele,
// as palavras dele entram na revisão de amanhã e a fluência repete o texto de ontem (já conhecido).
// Padrão de cada aula, testado frase a frase do texto; o assert no fim confere com os exemplos da própria aula.
const PART = 'been|done|gone|seen|made|taken|had|got|known|written|found|become|left|told|given|heard|met|lost|forgotten|grown|\\w+ed';
// adjetivos em -ed que não são voz passiva ("was tired")
const ADJ = 'tired|confused|embarrassed|excited|interested|bored|surprised|worried|scared|frightened|pleased|disappointed|relieved|amazed|annoyed|exhausted|shocked|ashamed|satisfied|married|retired|stressed|delighted|determined|convinced|terrified|impressed|amused|upset|used';
const GPAD = {
  'to-be': /\b(am|is|are)\b/i, 'to-be-not-questions': /\b(am|is|are) not\b|\b(isn't|aren't)\b|^(is|are|am) \w+/i,
  articles: /\b(a|an|the) \w+/i, 'plurals-this-that': /\b(this|that|these|those)\b/i,
  'present-simple-vs-continuous': /\b(am|is|are|'m|'re|'s) \w+ing\b/i, 'do-does': /\b(do|does|don't|doesn't)\b/i,
  'there-is-are': /\bthere (is|are|was|were)\b|\bthere's\b/i, can: /\b(can|can't|cannot)\b/i,
  possessives: /\b(my|your|his|its|our|their)\b|\b[A-Z]\w+'s\b/, 'in-on-under': /\b(under|next to|behind|between|in front of|on the|in the)\b/i,
  'was-were': /\b(was|were|wasn't|weren't)\b/i, 'past-regular': /\b\w{3,}ed\b/i,
  'past-irregular': /\b(went|came|saw|took|made|got|had|said|told|gave|found|thought|knew|left|felt|bought|brought|ran|began|wrote|spoke|ate|drank|met|sat|stood|sent|kept|lost|paid|heard)\b/i,
  did: /\b(did|didn't)\b/i, 'going-to': /\bgoing to \w+/i, will: /\b(will|won't)\b|\w'll\b/i,
  comparatives: /\b\w+er than\b|\bmore \w+ than\b|\b(better|worse|less) than\b|\bthe (best|worst|most \w+|(\w+i|larg|small|old|young|tall|short|long|high|low|fast|slow|cheap|clos|near|great|strong|hard|kind|quick|loud|nic|saf|lat|bigg|hott)est)\b/i,
  'much-many-some-any': /\b(much|many|some|any|a lot of)\b/i,
  'in-on-at-time': /\b(at (\d|night|noon|midnight|the weekend)|on (monday|tuesday|wednesday|thursday|friday|saturday|sunday|\w+day)|in (january|february|march|april|june|july|august|september|october|november|december|the morning|the afternoon|the evening|\d{4}|summer|winter))\b/i,
  frequency: /\b(always|usually|often|sometimes|rarely|never|every (day|week|morning|night))\b/i,
  'present-perfect': new RegExp(`(\\b(have|has|haven't|hasn't)|'ve) (never |already |just |ever |not )?(${PART})\\b`, 'i'),
  'perfect-vs-past': new RegExp(`(\\b(have|has|haven't|hasn't)|'ve) (never |already |just |ever )?(${PART})\\b|\\bago\\b`, 'i'),
  'for-since-just-already-yet': /\b(since|already|yet|just)\b|\bfor (\w+ )?(years|months|weeks|days|hours|minutes|a long time|ages)\b/i,
  'past-continuous': /\b(was|were) \w+ing\b/i,
  'first-conditional': /\bif\b[^.]*(\b(will|won't)\b|\w'll\b)|\b(will|won't)\b[^.]*\bif\b/i,
  'second-conditional': /\bif\b[^.]*\b(would|wouldn't|could)\b|\b(would|wouldn't)\b[^.]*\bif\b|\bif (i|he|she|it) were\b/i,
  'must-have-to-should': /\b(must|mustn't|should|shouldn't|have to|has to|had to)\b/i,
  'gerund-infinitive': /\b(enjoy|stop|finish|mind|avoid|keep|want|decide|hope|need|plan|try|like|love|hate|start|begin|agree|refuse|learn|forget|remember)(s|ed|ped|d)? (to \w+|\w+ing)\b/i,
  'relative-clauses': /\b(?!(of|wonder|wondered|know|knew|ask|asked|remember|about|see|tell|told|decide|understand|matter)\b)\w+,? (who|which|whose) \w+|\b(place|city|town|house|room|street|country|village|area|office|school|restaurant|hotel|world|building|day|moment) where\b/i,
  'passive-voice': new RegExp(`\\b(is|are|was|were|be|been|being) (?!(${ADJ})\\b)(${PART}|built|sold|paid|held|kept|bought|caught|taught|spoken|chosen|stolen)\\b`, 'i'),
  'present-perfect-continuous': /(\b(have|has)|'ve|'s) been \w+ing\b/i,
  'past-perfect': new RegExp(`(\\bhad|'d) (never |already |just |not )?(${PART})\\b`, 'i'),
  'third-conditional': /\b(would|could|might)(n't)? have \w+/i,
  'reported-speech': /\b(said|told \w+|asked( \w+)?|explained|admitted|promised|replied|answered)( to \w+)? (that|if|whether)\b/i,
  deduction: /\b(must|might|may|could|can't|couldn't) (be|have been|have \w+ed)\b/i, 'used-to': /\bused to \w+|\bwould always\b/i,
  wish: /\b(wish|wishes|wished|if only)\b/i,
  'phrasal-verbs': /\b(get|gets|got|give|gave|take|took|turn|turned|look|looked|come|came|go|went|put|set|pick|picked|find|found|run|ran|bring|brought|carry|carried|figure|figured|work|worked|break|broke|make|made|wake|woke|show|showed|grow|grew|give|calm|sort|fill|filled|hang|hung|throw|threw)( \w+)? (up|out|off|down|back|over|away|around)\b/i,
  'mixed-conditionals': /\bif\b[^.]*\b(had|hadn't|were|weren't|was)\b[^.]*\b(would|wouldn't)\b|\b(would|wouldn't)\b[^.]*\bif\b[^.]*\b(had|hadn't)\b/i,
  inversion: /^(never|rarely|seldom|not only|not until|hardly|scarcely|no sooner|only (when|after|then|by|once|if)|little|under no|at no time|so \w+)\b[^.]*?\b(did|had|have|has|was|were|is|are|do|does|could|would|will|can|should)\b|^(had|were|should) (i|we|he|she|they|you|it)\b/i,
  'cleft-sentences': /^(it (was|is|wasn't|isn't)|it's) (not )?(\S+ ){1,4}(that|who) |^(what|all) [^.]*\b(is|was)\b/i,
  'future-continuous-perfect': /\bwill (be \w+ing|have \w+|not have \w+)\b|\w'll (be \w+ing|have \w+)\b/i,
  'advanced-passive': /\b(is|was|are|were) (said|thought|believed|known|expected|reported|considered|supposed|rumoured|rumored) to\b|\b(have|has|had|get|got|getting|having) (\w+ )?(\w+ )?(cut|done|fixed|repaired|painted|cleaned|delivered|checked|stolen|taken)\b|\b(being|been) \w+ed\b/i,
  'participle-clauses': /^(\w+ing|having \w+|(\w+ed|given|seen|written|known|left|born|built) (by|in|with|at|from))\b[^,]*,|, \w+ing\b/i,
  subjunctive: /\b(insist|suggest|recommend|demand|request|propose|ask|require)(ed|s)? that\b|\b(essential|important|vital|crucial|necessary) that\b|\bif (i|he|she|it) were\b|\bbe it\b|\bcome what may\b|\bso be it\b/i,
  'ellipsis-substitution': /\b(so|neither|nor) (do|does|did|am|is|was|have|has|had|can|could|would|will) \w+|\b(think|hope|guess|suppose|afraid) (so|not)\b|\b(i|you|we|they|he|she|it) (did|do|does|was|were|have|had|can|could|would|will)(n't| not)?[.!]?$/i,
  hedging: /\b(perhaps|arguably|seems?|seemed|appears?|appeared|apparently|tend to|tends to|likely|somewhat|to some extent|presumably|possibly|might|may well|suggests?)\b/i,
  'emphasis-discourse': /\b(indeed|nevertheless|nonetheless|moreover|furthermore|however|in fact|after all|what's more|on the other hand|above all|the thing is|as a matter of fact|admittedly|even so)\b|\b(do|does|did) (\w+ )?(want|know|care|like|need|love|believe|think|hope|make|try|matter)\b/i,
  'cal-days': /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend|today|tomorrow|yesterday)\b/i,
  'cal-months': /\b(january|february|march|april|june|july|august|september|october|november|december|spring|summer|autumn|fall|winter)\b|\bMay\b/i,
  'cal-day-parts': /\b(morning|afternoon|evening|night|noon|midnight|tonight)\b/i,
  'num-0-20': /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)\b|\b(1?\d|20)\b/i,
  'num-tens': /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b|\b[2-9]\d\b/i,
  'num-big': /\b(hundred|thousand|million|billion)\b|\b\d{3,}\b|\b\d{1,3}(,\d{3})+\b/i,
  'num-ordinals': /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|\d+(st|nd|rd|th))\b/i,
  'num-time-money': /\b\d{1,2}(:\d\d)?\s*(am|pm|a\.m\.|p\.m\.|o'clock)|\$\d|\b(dollars?|cents?|reais|real|euros?|pounds?|o'clock|half past|quarter (past|to))\b/i,
};
const frasesDe = t => t ? t.text.split(/\n+/).flatMap(sentences).map(s => s.trim()).filter(Boolean) : [];
const exemplos = (gid, t) => GPAD[gid] ? frasesDe(t).filter(s => GPAD[gid].test(s)) : [];
for (const l of GRAMMAR) console.assert(GPAD[l.id] && l.steps.some(s => s.en && GPAD[l.id].test(s.en)), 'padrão da aula ' + l.id);
// Primeiros passos ainda não terminados no A1: o passo "Ler" vira a próxima lição (texto ainda é difícil demais)
const passoNovo = () => nivelDe() === 'A1' && typeof PASSOS !== 'undefined' ? PASSOS.find(L => !PS().stars[L.id]) : null;
// Conversa do dia: o Doxie conversa sobre o texto que a pessoa leu, reusando as palavras dele
function temaTexto(a) {
  const t = a.texto && findText(a.texto); if (!t) return;
  TEMAS.texto = ['Sobre o texto de hoje', `The learner has just read the story "${t.title}" in the app. The story: """${t.text}"""
Talk with them about it: ask what happened, what they think about the people and their choices, and connect it to the learner's own life.
Naturally reuse some words from the story: ${Object.keys(t.vocab || {}).join(', ')}. Do not retell the story; let the learner tell it.`];
}

// Matérias do dia: o Doxie escolhe uma vez por dia (e de novo se o nível mudar), para a pessoa não ter que decidir.
const nivelDe = () => LEVELS.includes(st.level) ? st.level : 'B1'; // PDF importado: usa B1 para aulas e conversa
const diaN = () => Math.floor(Date.parse(dia()) / 864e5);
function agenda() {
  const nv = nivelDe(), a = st.agenda;
  if (a?.dia === dia() && a.nivel === nv) return temaTexto(a), a;
  const lv = LIB[nv] || [], ult = st.last && lv.find(t => t.id === st.last);
  // texto e aula escolhidos juntos: o texto que estava lendo (ou um dos 4 próximos não lidos) e, entre as 3 próximas
  // aulas da trilha, o par com mais exemplos da regra no texto (empate: a aula e o texto que vêm antes)
  const aulas = GRAMMAR.filter(l => l.level === nv), pend = aulas.filter(l => !st.done['g:' + l.id]);
  // o "texto da aula" (escrito para aquela regra, campo aula) ganha de qualquer texto da Biblioteca
  const prox = pend.slice(0, 3), daAula = lv.filter(t => !st.done[t.id] && prox.some(l => l.id === t.aula));
  // texto de aula já feita também entra (revisa a regra); antes ele só servia enquanto a aula estava pendente
  const textos = ult && !st.done[ult.id] ? [ult] : [...lv.filter(t => !st.done[t.id] && (!t.aula || st.done['g:' + t.aula])).slice(0, 4), ...daAula];
  let par = [textos[0], pend[0], -1];
  for (const l of prox) for (const t of textos) { const n = t.aula === l.id ? 4 : Math.min(3, exemplos(l.id, t).length); if (n > par[2]) par = [t, l, n]; }
  let texto = par[0] || lv[diaN() % (lv.length || 1)], nova = par[1];
  const temas = Object.keys(TEMAS).filter(k => k !== 'livre' && k !== 'texto');
  // aulas que a avaliação mandou revisar vêm primeiro, uma por dia
  const rev = aulas.find(l => l.id === st.revisarAulas?.[0]); if (rev) st.revisarAulas.shift();
  if (a && a.dia !== dia() && Object.keys(a.feito || {}).length) st.diasEstudo = (st.diasEstudo || 0) + 1;
  // a cada 4 dias de estudo: dia de revisão com a regra que a pessoa errou na revisão, ou a que está para voltar
  const vistas = aulas.filter(l => st.gsr?.[l.id]).sort((x, y) => st.gsr[x.id].due - st.gsr[y.id].due);
  const errada = aulas.find(l => st.gsrRever?.includes(l.id));
  const diaRev = (st.diasEstudo || 0) % 4 === 3 && (errada || vistas[0]);
  if (diaRev && !rev && errada) st.gsrRever = st.gsrRever.filter(id => id !== errada.id);
  // dia de revisão (pedida pela avaliação, ou trilha do nível já feita): um texto ainda não lido da mesma regra,
  // para revisar o conteúdo sem repetir a história
  const revisa = rev || diaRev || (!pend.length && aulas[diaN() % (aulas.length || 1)]);
  if (revisa && !(ult && !st.done[ult.id])) {
    const naoLidos = lv.filter(t => !st.done[t.id]);
    texto = naoLidos.find(t => t.aula === revisa.id) || naoLidos.slice(0, 8).reduce((m, t) => exemplos(revisa.id, t).length > exemplos(revisa.id, m || t).length ? t : m, naoLidos[0]) || texto;
    nova = null;
  }
  // fluência: o texto do dia anterior, se a pessoa leu (mesmo nível); senão, continua o que já era
  const flu = a && a.dia !== dia() && a.nivel === nv && st.done[a.texto] ? a.texto : a?.nivel === nv ? a.flu : null;
  st.agenda = { dia: dia(), nivel: nv, texto: texto?.id, gram: (revisa || nova || aulas[diaN() % (aulas.length || 1)])?.id, revisaAula: !!revisa || !nova,
    tema: texto ? 'texto' : temas[diaN() % temas.length], flu, passo: passoNovo()?.id };
  temaTexto(st.agenda); save(); return st.agenda;
}
// O que estudar em cada passo hoje, em palavras
function materia(k) {
  const a = agenda(), t = a.texto && findText(a.texto), g = GRAMMAR.find(l => l.id === a.gram), n = dueCards().length, nr = regrasDevidas().length;
  const ex = g && exemplos(g.id, t).length, f = findText(a.flu) || t, pn = a.passo && PASSOS.find(L => L.id === a.passo);
  const aula = g ? `${a.revisaAula ? 'revisar a aula' : 'aula'} “${g.title}”${ex ? ', com exemplos do texto de hoje' : ''}` : '';
  return {
    foco: n || nr ? `Revisar ${[nr && `${nr} regra${nr > 1 ? 's' : ''}`, n && `${n} palavra${n > 1 ? 's' : ''}`].filter(Boolean).join(' e ')}${aula ? ' e depois ' + aula : ''}` : aula ? aula[0].toUpperCase() + aula.slice(1) : 'Revisar o vocabulário',
    ler: pn ? `Primeiros passos: lição “${pn.title}”` : t ? `Texto “${t.title}”${st.done[t.id] ? ' (reler)' : ''}. As palavras novas dele entram na sua revisão de amanhã` : 'Um texto da Biblioteca',
    ouvir: t ? `Ouvir a narração de “${t.title}” do começo ao fim` : 'Ouvir a narração de um texto',
    falar: a.tema === 'texto' && t ? `Conversar com o Doxie sobre “${t.title}”` : `Conversa: ${TEMAS[a.tema][0]}`,
    fluencia: f ? `Repetir frases de “${f.title}”${f !== t ? ', o texto de ontem' : ''}` : 'Repetir frases do seu nível',
  }[k];
}
// Palavras do texto lido entram sozinhas na revisão, para amanhã (sem a pessoa ter que salvar uma a uma)
function vocabParaRevisao(id) {
  const t = findText(id); if (!t?.vocab || !guiaOn()) return;
  const amanha = new Date(); amanha.setHours(24, 0, 0, 0);
  const fr = frasesDe(t), tem = new Set(st.cards.map(c => c.term.toLowerCase()));
  for (const [term, meaning] of Object.entries(t.vocab)) {
    if (tem.has(term.toLowerCase())) continue;
    const re = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
    st.cards.push({ id: Date.now() + Math.random(), term, ctx: fr.find(s => re.test(s)) || '', kind: 'word', meaning, ctxTr: '', src: t.title, due: +amanha, ivl: 0, ease: 2.5, reps: 0 });
  }
  updateDue(); save();
}
// Fim de uma aula de gramática: frases do texto de hoje que usam a regra
window.gramExemplos = gid => {
  const el = $('gTexto'), a = agenda(), t = a.texto && findText(a.texto), ex = exemplos(gid, t).slice(0, 3); if (!el) return;
  el.hidden = !ex.length; if (!ex.length) return;
  const re = new RegExp(GPAD[gid].source, 'gi'), marca = s => esc(s.replace(re, m => '\u0001' + m + '\u0002')).replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>');
  el.innerHTML = `<h3>📖 No texto de hoje, “${esc(t.title)}”</h3>${ex.map(s => `<p>${marca(s)}</p>`).join('')}<small class="muted">Repare na regra que você acabou de ver, usada numa história de verdade.</small>`;
};
// Repetição espaçada das regras: cada aula feita volta em 2, 5, 12 e 30 dias, com 2 perguntas rápidas antes das palavras.
// Errou: a regra volta amanhã (do zero) e a aula inteira entra no próximo dia de revisão.
const GSR = [2, 5, 12, 30];
const meiaNoite = d => { const x = new Date(); x.setHours(24 * d, 0, 0, 0); return +x; };
const quizDe = id => (GRAMMAR.find(l => l.id === id)?.steps || []).map(s => s.show).filter(s => s?.k === 'quiz' && Array.isArray(s.opts) && typeof s.ok === 'number');
window.regraFeita = id => { st.gsr ||= {}; if (!st.gsr[id] && quizDe(id).length) { st.gsr[id] = { n: 0, due: meiaNoite(GSR[0]), erros: 0 }; save(); } };
const regrasDevidas = () => Object.entries(st.gsr || {}).filter(([, r]) => r.n < GSR.length && r.due <= Date.now()).map(([id]) => id);
const pendRev = () => dueCards().length + regrasDevidas().length;
function proxGsr(r, ok) {
  if (ok) { r.n++; r.due = meiaNoite(GSR[r.n] || 0); } else { r.n = 0; r.erros = (r.erros || 0) + 1; r.due = meiaNoite(1); }
  return r;
}
function regraRevisada(id, ok) {
  proxGsr(st.gsr[id], ok);
  if (!ok) { st.gsrRever ||= []; if (!st.gsrRever.includes(id)) st.gsrRever.push(id); }
  save();
}
for (const k of Object.keys(st.done)) if (k.startsWith('g:')) regraFeita(k.slice(2)); // aulas feitas antes disto também entram
{ const r = proxGsr({ n: 0, erros: 0 }, true); console.assert(r.n === 1 && r.due === meiaNoite(5), 'gsr acerto');
  proxGsr(r, false); console.assert(r.n === 0 && r.erros === 1 && r.due === meiaNoite(1), 'gsr erro'); }
// a revisão mostra primeiro as regras devidas (perguntas das próprias aulas), depois os cartões de palavras
let RG = null;
const _renderReview = renderReview;
renderReview = function () {
  const id = RG?.id || regrasDevidas()[0]; if (!id) return _renderReview();
  if (!RG) { const qs = quizDe(id), n = st.gsr[id].n; RG = { id, qs: [...new Set([qs[n % qs.length], qs[(n + 1) % qs.length]])], i: 0, certas: 0, resp: null }; }
  const g = GRAMMAR.find(l => l.id === id), q = RG.qs[RG.i], r = RG.resp, ultima = RG.i === RG.qs.length - 1, nw = dueCards().length;
  const fim = r != null && ultima, todas = RG.certas === RG.qs.length;
  $('reviewBox').innerHTML = `<p class="muted">Revisão da regra <b>${esc(g.title)}</b>: pergunta ${RG.i + 1} de ${RG.qs.length}${nw ? `. Depois, ${nw} palavra${nw > 1 ? 's' : ''}` : ''}</p>
    <div class="card"><div class="front">${q.emoji || '❓'} ${tirarMarca(q.q)}</div>
    <div class="gpopts rgopts">${q.opts.map((o, k) => `<button data-rg="${k}" ${r != null ? 'disabled' : ''} class="${r != null && k === q.ok ? 'certa' : r === k ? 'errada' : ''}">${tirarMarca(o)}</button>`).join('')}</div>
    ${r == null ? '' : `<p>${r === q.ok ? '✓ Certo!' : '✗ A resposta certa é: <b>' + tirarMarca(q.opts[q.ok]) + '</b>'}</p>
      ${fim ? `<p class="muted">${todas ? `Regra firme! Ela volta ${GSR[st.gsr[id].n + 1] ? 'daqui a ' + GSR[st.gsr[id].n + 1] + ' dias' : 'só se você errar na avaliação'}.` : 'Essa regra volta amanhã, e a aula entra no próximo dia de revisão, com um texto novo.'}</p>` : ''}
      <div class="bar">${fim && !todas ? `<button data-rgaula="1">📘 Rever a aula agora</button>` : ''}<button class="primary" data-rgprox="1" style="flex:1">${fim ? 'Continuar' : 'Próxima'}</button></div>`}</div>`;
  $('reviewBox').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rg != null && RG.resp == null) { RG.resp = +b.dataset.rg; const ok = RG.resp === q.ok; if (ok) RG.certas++; beep(ok); return renderReview(); }
    if (!b.dataset.rgprox && !b.dataset.rgaula) return;
    if (!fim) { RG.i++; RG.resp = null; return renderReview(); }
    regraRevisada(id, todas); RG = null; $('reviewBox').onclick = null; ponto('revisao');
    if (b.dataset.rgaula) { st.glevel = g.level; show('vGram'); return openGram(id); }
    renderReview();
  };
};
// Caminho do nível: todas as aulas em ordem, com o que já foi feito, o de hoje, quando cada regra volta e os textos lidos
function caminho() {
  const nv = nivelDe(), a = agenda(), aulas = GRAMMAR.filter(l => l.level === nv); if (!aulas.length) return '';
  const falta = 3 - (st.diasEstudo || 0) % 4;
  return `<div class="gcaminho"><h3>Seu caminho no ${nv}</h3>
    <p class="muted">Cada dia uma aula nova, com um texto feito para ela. A cada 4 dias de estudo, um dia de revisão: uma regra que já viu volta, com outro texto. ${falta ? `Próximo dia de revisão: daqui a ${falta} dia${falta > 1 ? 's' : ''} de estudo.` : '<b>Hoje é dia de revisão.</b>'}</p>
    <ol>${aulas.map(l => {
      const r = st.gsr?.[l.id], feita = st.done['g:' + l.id], hoje = l.id === a.gram, firme = r && r.n >= GSR.length;
      const tx = (LIB[nv] || []).filter(t => t.aula === l.id), lidos = tx.filter(t => st.done[t.id]).length;
      const info = hoje ? (a.revisaAula ? 'revisão hoje' : 'hoje') : firme ? 'fixada' : r ? `revisão ${when(r.due)}` : feita ? 'feita' : '';
      return `<li class="${hoje ? 'hoje' : firme ? 'firme' : feita ? 'feita' : ''}"><span class="gcb" aria-hidden="true">${hoje ? '●' : firme ? '★' : feita ? '✓' : ''}</span>
        <span>${esc(l.title)}${r?.erros && !firme ? ' <small class="gcerro">a reforçar</small>' : ''}</span><small>${info}${tx.length ? ` · 📖 ${lidos}/${tx.length}` : ''}</small></li>`;
    }).join('')}</ol></div>`;
}
function irPasso(k, refazer) {
  const a = agenda(), t = a.texto && findText(a.texto);
  if (k === 'foco') { if (pendRev() && !refazer) return show('vReview'); st.glevel = a.nivel; show('vGram'); return a.gram && openGram(a.gram); }
  if (k === 'ler' && a.passo && (refazer || !PS().stars[a.passo])) { show('vStart'); return startLesson(a.passo); }
  if (k === 'ler') { if (!t) return show('vLib'); if (refazer) st.page[t.id] = 0; return openText(t.id); }
  if (k === 'ouvir') { if (!t) return show('vLib'); st.page[t.id] = 0; openText(t.id); $('play').click(); ouvirTudo = true; return; } // narração do texto inteiro, sozinha
  if (k === 'falar' && CV.tema !== a.tema) { CV.tema = a.tema; CV.hist = []; }
  if (k === 'fluencia' && SH.texto !== (a.flu || a.texto)) { SH.texto = a.flu || a.texto; SH.s = null; }
  falarModo = k === 'fluencia' ? 'shadow' : 'conversa'; show('vFalar');
}
// Passo "Ler" do plano: a pessoa lê sozinha o texto do dia, sem a narração (tocar numa palavra continua valendo).
// A narração volta no passo "Ouvir", ou quando ela pula o "Ler".
function lerSozinho() {
  const a = guiaOn() && agenda(), i = a ? passoAtual() : -1;
  const so = !!(a && cur && cur.t.id === a.texto && !a.passo && i >= 0 && ORDEM[i][0] === 'ler' && !pulado('ler'));
  $('vRead').classList.toggle('lersozinho', so);
  for (const id of ['play', 'sPrev', 'sNext', 'sAgain']) $(id).disabled = so;
  let av = $('lerAviso'); if (!av) { av = document.createElement('p'); av.id = 'lerAviso'; av.className = 'leraviso'; document.querySelector('#stage .player').after(av); }
  av.hidden = !so; av.textContent = '📖 Nesta etapa, leia por conta própria, sem a narração. Se travar numa palavra, toque nela. No próximo passo, “Ouvir”, você escuta o texto inteiro.';
}
const _openText = openText; openText = id => { _openText(id); lerSozinho(); };
function comecaGuiado() { st.guia = true; st.guiaDia = dia(); if (temRodada()) novaRodada(); save(); const i = passoAtual(); if (i >= 0) irPasso(ORDEM[i][0]); renderBanner(); }

// Fim de uma matéria (chamado por app.js, grammar.js e pelos pontos do Doxie): marca o passo como feito
// e, no estudo guiado, entrega na hora a próxima matéria, sem a pessoa ter que procurar.
const META_CONTA = { fala: 6, frase: 5 }; // respostas na conversa e frases bem repetidas que fecham o passo
const FEITO_MSG = { foco: 'Memória aquecida', ler: 'Texto lido', ouvir: 'Narração ouvida', falar: 'Conversa feita', fluencia: 'Frases repetidas' };
function guiaFeito(x, id) {
  const a = agenda(), antes = passoAtual(); a.feito ||= {}; a.conta ||= {};
  if (x === 'revisao' && !pendRev()) a.feito.revisao = true;
  if (x === 'gram' && (id === a.gram || antes === 0)) a.feito.gram = true;
  if ((x === 'ler' || x === 'ouvir') && (!id || id === a.texto)) a.feito[x] = true;
  if (x === 'ler' && id) vocabParaRevisao(id);
  if (x === 'licao' && a.passo) a.feito.ler = true; // iniciante: a lição dos Primeiros passos é a leitura do dia
  if (META_CONTA[x] && (a.conta[x] = (a.conta[x] || 0) + 1) >= META_CONTA[x]) a.feito[x === 'fala' ? 'falar' : 'fluencia'] = true;
  if ((a.feito.revisao || !pendRev()) && (a.feito.gram || !a.gram)) a.feito.foco = true;
  save(); renderBanner(); if (cur) lerSozinho();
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
  el.innerHTML = `<div class="gproxbox" role="dialog" aria-modal="true" aria-labelledby="gProxT"><img src="${DX(fim ? 'comemorando' : k ? 'correndo' : 'farejando')}" alt="">
    <div><h2 id="gProxT">${titulo}</h2>
    ${fim && temRodada() ? `<p><b>🎉 Rodada ${agenda().rodada || 1} de ${rodadas()} concluída!</b> Para completar o seu tempo de hoje, eu já separei matéria nova: outro texto, a próxima aula e outra conversa.</p>`
      : fim ? `<p><b>🎉 Você terminou o plano de hoje!</b> Amanhã eu escolho as próximas matérias.${aval ? ' E você já pode tentar a avaliação para subir de nível.' : ''}</p>`
      : !k ? `<p>Ainda falta hoje: <b>${resto.map(([, n]) => n).join(', ')}</b>. Volte quando puder, eu te lembro.${adiantar() ? ' Enquanto isso, quer adiantar a matéria de amanhã?' : ''}</p>`
      : `<p>Próximo: <b>${i + 1}. ${ORDEM[i][1]}</b></p><p class="gpmat">📌 ${esc(mat || materia(k))}</p><p class="muted">${nota || ORDEM[i][2]}</p>`}
    <div class="gproxbt">${fim && temRodada() ? '<button class="primary" data-px="rodada">Começar a próxima rodada</button><button data-px="x">Agora não</button>' : fim ? `<button class="primary" data-px="guia">${aval ? 'Ver a avaliação' : 'Ver o plano'}</button>${agenda().gram ? '<button data-px="refazer">↺ Refazer a aula de hoje</button>' : ''}${adiantar()}<button data-px="x">Fechar</button>`
      : !k ? `${adiantar().replace('<button', '<button class="primary"')}<button data-px="x">Até mais tarde</button><button data-px="guia">Ver o plano</button>`
      : '<button class="primary" data-px="ir">Vamos</button><button data-px="pular">Não posso agora</button>'}</div></div></div>`;
  el.hidden = false; el.querySelector('.primary, button').focus();
  el.onclick = e => {
    const b = e.target.closest('[data-px]')?.dataset.px; if (!b && e.target !== el) return;
    el.hidden = true;
    if (b === 'ir') irPasso(k);
    if (b === 'pular') pular(k);
    if (b === 'refazer') irPasso('foco', true);
    if (b === 'rodada') { novaRodada(); irPasso(ORDEM[passoAtual()][0]); }
    if (b === 'guia') show('vGuia');
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (b === 'aula') { st.glevel = agenda().nivel; show('vGram'); openGram(id); }
    if (b === 'texto') openText(id);
  };
  el.onkeydown = e => { if (e.key === 'Escape') el.hidden = true; };
}
// pontos do Doxie que também fecham matérias: cada cartão revisado e cada fala/frase
const _ponto = ponto; ponto = t => { _ponto(t); if (t === 'revisao') guiaFeito('revisao'); if (t === 'licao') guiaFeito('licao'); if (t === 'fala') guiaFeito(falarModo === 'shadow' ? 'frase' : 'fala'); };

// Barra do estudo guiado (todas as telas menos o Guia): passo atual, tempo e o botão para o próximo
let passoVisto = null;
// Meta de hoje dentro da aba Falar: quantas respostas (conversa) ou frases (repetir) faltam para seguir para o próximo passo
function renderMetaFalar() {
  const el = $('fMetaG'), k = falarModo === 'shadow' ? 'fluencia' : 'falar', c = k === 'falar' ? 'fala' : 'frase';
  if (!el || !guiaOn() || !$('vFalar').classList.contains('on')) return el && (el.hidden = true);
  const a = agenda(), n = Math.min(a.conta?.[c] || 0, META_CONTA[c]), meta = META_CONTA[c], m = Math.round(planoAtual()[k] / rodadas()), f = Math.min(minRodada(k), m), ok = passoFeito(k);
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
  if (i < 0 && temRodada()) { b.innerHTML = `<span>🎉 <b>Rodada ${agenda().rodada || 1} de ${rodadas()} feita!</b> Falta mais matéria para completar o seu tempo de hoje.</span><button data-gb="rodada" class="primary">Próxima rodada</button><button data-gb="x" aria-label="Fechar">✕</button>`; return; }
  if (i < 0) { b.innerHTML = `<span>🎉 <b>Plano de hoje completo!</b> ${typeof prontidao === 'function' && prontidao(nivelDe()).pronto ? 'Você já pode tentar a avaliação de nível, no Guia.' : 'O que você estudar a mais também conta.'}</span><button data-gb="x" aria-label="Fechar">✕</button>`; return; }
  const [k, nome] = ORDEM[i], m = Math.round(planoAtual()[k] / rodadas()), f = minRodada(k);
  const antes = passoVisto, acabou = antes !== null && antes < i && passoFeito(ORDEM[antes][0]); // acabou de concluir um passo
  passoVisto = i;
  const aqui = { foco: ['vReview', 'vGram', 'vStart', 'vVocab'], ler: ['vRead'], ouvir: ['vRead'], falar: ['vFalar'], fluencia: ['vFalar', 'vRead'] }[k].includes(v)
    && (v !== 'vFalar' || (falarModo === 'shadow') === (k === 'fluencia'));
  b.innerHTML = `<span>${acabou ? `✓ <b>${ORDEM[antes][1]}</b> feito! Próximo: ` : pulado(k) ? 'Ficou faltando: ' : `${rodadas() > 1 ? `Rodada ${agenda().rodada || 1} de ${rodadas()} · ` : ''}Passo ${i + 1} de ${ORDEM.length}: `}<b>${nome}</b> <small>${Math.min(f, m)}/${m} min${faltam().length > 1 ? ` · faltam ${faltam().length} matérias hoje` : ''}</small></span>
    ${aqui && !acabou ? '' : `<button data-gb="ir" class="primary">${acabou ? 'Vamos' : 'Ir para esse passo'}</button>`}<button data-gb="pular">Não posso agora</button><button data-gb="x" aria-label="Esconder a barra">✕</button>`;
}
$('gBanner').onclick = e => { const a = e.target.closest('[data-gb]')?.dataset.gb; if (a === 'ir') { const i = passoAtual(); if (i >= 0) irPasso(ORDEM[i][0]); renderBanner(); } if (a === 'pular') { const i = passoAtual(); if (i >= 0) pular(ORDEM[i][0]); } if (a === 'x') { sessionStorage.guiaFechado = 1; renderBanner(); } if (a === 'rodada') { novaRodada(); irPasso(ORDEM[passoAtual()][0]); } };
// troca de tela: atualiza a barra (show é a função de navegação do app.js)
const _show = show; show = v => { _show(v); if (v === 'vGuia') { renderPlano(); renderMeta(); } if (v === 'vLib') renderPlanoMini(); renderBanner(); };

function renderPlano() {
  const box = $('gPlano'); if (!box) return;
  const p = planoAtual(), meta = Object.values(p).reduce((a, b) => a + b), feito = totalHoje(), atual = passoAtual();
  box.innerHTML = `<div class="gphead"><h2>Seu plano de hoje</h2><span>${ORDEM.length - faltam().length} de ${ORDEM.length} matérias · ${feito} de ${meta} min</span></div>
    <p class="muted gpsoma">${ORDEM.map(([k]) => p[k]).join(' + ')} = ${meta} min por dia. ${rodadas() > 1 ? `Para encher esse tempo, o dia tem <b>${rodadas()} rodadas</b> (você está na ${agenda().rodada || 1}ª), cada uma com texto, aula e conversa novos. ` : ''}Cada matéria termina quando você conclui a atividade ou quando o tempo dela acaba, o que vier primeiro.</p>
    <label class="gptoggle"><input type="checkbox" id="gOn" ${guiaOn() ? 'checked' : ''}> Acompanhamento diário: o Doxie escolhe as matérias de cada dia e guia você passo a passo</label>
    <div class="gpopts" role="group" aria-label="Seu nível"><span>Seu nível:</span>${LEVELS.map(l => `<button data-nivel="${l}" class="${l === st.level ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="gpopts" role="group" aria-label="Tempo por dia"><span>Tempo por dia:</span>${Object.keys(PLANOS).map(m => `<button data-plano="${m}" class="${+m === +(st.plano || 40) ? 'on' : ''}">${m < 60 ? m + ' min' : m === 60 ? '1 h' : (m / 60 + ' h').replace('.', ',')}</button>`).join('')}</div>
    ${lembApi ? `<label class="gptoggle"><img class="glatido" src="${DX('latindo')}" alt=""><input type="checkbox" id="gLemb" ${st.lemb?.on ? 'checked' : ''}> Me lembrar todo dia às <input type="time" id="gHora" value="${st.lemb?.hora || '19:00'}"> se eu ainda não tiver estudado <small class="muted">(com latido 🐕)</small></label>` : ''}
    ${guiaOn() ? `<button class="primary gpgo" data-gb2="go">${temRodada() ? `Começar a rodada ${(agenda().rodada || 1) + 1} de ${rodadas()}` : atual < 0 ? 'Plano de hoje completo ✓ Estudar mais' : feito ? 'Continuar o estudo guiado' : 'Começar o estudo guiado'}</button>` : ''}
    ${ORDEM.map(([k, nome, porque], n) => { const t = TIPOS[k], f = minHoje(k), m = p[k], ok = passoFeito(k);
      return `<div class="gpitem${ok ? ' ok' : ''}${guiaOn() && n === atual ? ' agora' : ''}"><div><b>${guiaOn() ? (n + 1) + '. ' : ''}${nome}</b> <small>${t.termo}</small>${guiaOn() ? `<p class="gpmat">📌 Hoje: ${esc(materia(k))}</p>` : ''}${guiaOn() && typeof reforco === 'function' && reforco(k) ? `<p class="gpref">🎯 Reforço: ${reforco(k)}</p>` : ''}<p>${ok ? 'Feito hoje. Mais tempo aqui também conta.' : guiaOn() && pulado(k) ? '⏸ Você deixou para depois. Ainda dá tempo hoje.' : guiaOn() ? porque : t.dica}</p></div>
        <div class="gpbar" role="progressbar" aria-valuemin="0" aria-valuemax="${m}" aria-valuenow="${ok ? m : Math.min(f, m)}" aria-label="${nome}"><i style="width:${ok ? 100 : Math.min(100, f / m * 100)}%"></i></div>
        <span class="gpmin">${ok ? `✓ feito <small>${f} min</small>` : `${Math.min(f, 999)}/${m} min`}</span><button class="gir" data-passo="${k}" ${ok ? 'data-refazer="1" title="Fazer de novo a matéria de hoje"' : ''}>${ok ? '↺ Refazer' : 'Fazer agora'}</button></div>`; }).join('')}
    ${guiaOn() ? caminho() : ''}
    ${typeof cartaoNivel === 'function' ? cartaoNivel() : ''}
    ${dedicacao()}`;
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
