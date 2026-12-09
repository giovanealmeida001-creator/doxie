// Animação narrada que explica o método (aba Guia). Narração em audio/guia/c<i>.mp3, gerada por tools/gerar-guia-audio.mjs
// a partir do mesmo texto abaixo (o bloco entre CENAS e FIM é JSON, lido pelo gerador).
const CENAS = /*CENAS*/[
  {"t":"Aprender sozinho é possível","pose":"abertura","v":"intro","def":"Você não precisa de professor. Precisa de um método e de um pouco de estudo todo dia.","fala":"Oi! Eu sou o Doxie. Aprender um idioma sozinho é possível, sim. Você não precisa de professor, nem de talento especial. Pense em quem aprendeu a tocar violão vendo vídeos: o segredo foi um método, e um pouquinho de prática todo dia. Com o inglês é igual. Nos próximos minutos, eu vou te explicar esse método, com calma, uma parte de cada vez."},
  {"t":"Como o cérebro aprende um idioma","pose":"pensando","v":"cerebro","def":"A gente aprende um idioma entendendo mensagens, e não decorando regras.","fala":"Primeiro, uma ideia importante. O cérebro aprende um idioma quando entende mensagens. Foi assim que você aprendeu português: quando criança, ninguém te explicou o que é um verbo. Você ouvia a sua mãe dizer: pega a bola, e via ela apontando para a bola. Entendeu a mensagem, e a palavra ficou. As regras ajudam, mas o que faz o idioma ficar na cabeça é entender muita coisa. Por isso, o nosso método tem quatro partes: lembrar, entender, usar e automatizar."},
  {"t":"1. Lembrar","sub":"repetição espaçada","pose":"procurando","v":"cartas","def":"Repetição espaçada: tentar lembrar de uma palavra antes de ver a resposta, em dias cada vez mais distantes.","fala":"A primeira parte é lembrar. Toda vez que você toca numa palavra que não conhece, ela vira um cartão de revisão. No dia seguinte, eu mostro a palavra em inglês, e você tenta lembrar o significado antes de virar o cartão. É como procurar a chave do carro na memória: o esforço de procurar é justamente o que deixa a lembrança mais forte. Ler a resposta direto não tem o mesmo efeito."},
  {"t":"Por que revisar em dias diferentes","sub":"a curva do esquecimento","pose":"confuso","v":"dias","def":"Cada vez que você lembra, a memória dura mais. Por isso a próxima revisão fica mais longe.","fala":"Mas por que revisar em dias diferentes? Porque a gente esquece rápido. Lembra do nome de alguém que você conheceu numa festa? No dia seguinte, já sumiu. Com palavras novas acontece o mesmo. Se você revisa uma vez, lembra por um dia. Revisa de novo, lembra por três dias. Depois por uma semana, depois por um mês. Mais de trezentos experimentos mostram que espaçar as revisões funciona muito melhor do que estudar tudo de uma vez. E você não precisa contar nada: eu calculo esses dias para você."},
  {"t":"2. Entender lendo","sub":"input compreensível","pose":"lendo","v":"texto","def":"Input compreensível: textos e áudios que você entende quase tudo, com poucas palavras novas.","fala":"A segunda parte é entender, e ela é a mais importante. Você vai ler textos do seu nível, onde quase todas as palavras você já conhece, e só algumas são novas. Veja o exemplo na tela: você entende a frase inteira, menos uma palavra. Mas se o cachorro passeia no parque numa manhã com sol, dá para adivinhar que a palavra nova quer dizer ensolarado. Pelo contexto, você descobre o significado quase sem perceber. E se travar, é só tocar na palavra para ver a tradução."},
  {"t":"2. Entender ouvindo","sub":"input compreensível","pose":"ouvindo","v":"ouvir","def":"Ouvir o que você acabou de ler ensina o ouvido a reconhecer as mesmas palavras.","fala":"Depois de ler, você ouve. Pode ser a narração do mesmo texto, ou um vídeo com legenda em inglês. Como você acabou de ver aquelas palavras escritas, o seu ouvido começa a reconhecê-las na fala. É como uma música: depois que você lê a letra, fica muito mais fácil entender o cantor. Por isso, a maior parte do seu tempo de estudo vai para ler e ouvir."},
  {"t":"3. Usar","sub":"output","pose":"falando","v":"chat","def":"Output: falar e escrever. É quando você usa o que aprendeu.","fala":"A terceira parte é usar. Você conversa comigo, falando ou escrevendo, sobre um tema do dia: pedir comida no restaurante, fazer o check-in no aeroporto, responder numa entrevista de emprego. É como aprender a andar de bicicleta: dá para ler sobre isso, mas só pedalando você aprende de verdade. Não tenha medo de errar. Errar faz parte do aprendizado."},
  {"t":"Perceber o que falta","sub":"noticing","pose":"pensando","v":"noticing","def":"Noticing: perceber a diferença entre o que você disse e o jeito certo de dizer.","fala":"Quando você erra, eu mostro o jeito certo, logo abaixo da sua frase. Olha o exemplo: a pessoa queria dizer eu fui à praia, mas usou o verbo ir no presente, como se dissesse eu vou à praia. Logo abaixo, aparece o verbo no passado. Nesse momento, você percebe exatamente o que faltava. E o que você percebe sozinho, você aprende muito mais rápido do que lendo uma regra."},
  {"t":"4. Automatizar","sub":"fluência e shadowing","pose":"lado","v":"eco","def":"Shadowing: ouvir uma frase e repetir junto, imitando o ritmo e a entonação.","fala":"A quarta parte é automatizar. Saber uma frase não é o mesmo que falar sem pensar. Pense em dirigir: no começo, você pensa em cada pedal. Com a prática, faz tudo no automático. Com o idioma é igual. Você ouve uma frase curta, e repete junto, imitando o ritmo e a entonação, várias vezes, até ela sair sem esforço, como uma sombra da voz original. Eu escuto a sua voz, e digo o quanto ficou parecido."},
  {"t":"O seu dia comigo","sub":"estudo guiado","pose":"correndo","v":"agenda","def":"Você escolhe o nível e o tempo. Eu escolho as matérias do dia e te levo de uma para outra.","fala":"Agora, como fica o seu dia. Você escolhe o seu nível e quanto tempo quer estudar. Todo dia, eu escolho as matérias para você: quais palavras revisar, qual aula de gramática, qual texto ler e qual conversa ter. Você não precisa pensar no que estudar. É só apertar começar, e eu te levo de um passo para o outro, medindo o tempo sozinho. Se preferir estudar do seu jeito, é só desligar o acompanhamento."},
  {"t":"Subir de nível","sub":"avaliação","pose":"comemorando","v":"nivel","def":"Quando você estiver pronto, faça a avaliação: ela diz se já dá para passar ao próximo nível.","fala":"E quando você vai para o próximo nível? Quando já tiver lido boa parte dos textos e feito as aulas do seu nível, eu te aviso. Aí você faz uma avaliação rápida: primeiro diz o que já consegue fazer em inglês, como se apresentar ou contar o seu fim de semana. Depois, responde algumas perguntas. Se for bem, você sobe de nível. Se não, eu te mostro exatamente o que revisar."},
  {"t":"Todo dia, um pouco","pose":"brincando","v":"plano","def":"Pouco todo dia vale mais do que muito de vez em quando. Serve para qualquer idioma.","fala":"Lembre: vinte minutos todo dia valem mais do que três horas no domingo. É como regar uma planta: um pouco de água todo dia faz ela crescer, e um balde de uma vez só não adianta. Esse método serve para qualquer idioma. Lembrar, entender, usar e automatizar. Vamos começar?"}
]/*FIM*/;

// Desenho de cada cena (só HTML e CSS: anima sozinho quando a cena entra)
const VISUAL = {
  // os --d (atraso de cada elemento) acompanham o ritmo da narração de cada cena
  intro: () => '<div class="ga-ondas"><i></i><i></i><i></i></div>',
  cerebro: () => `<div class="ga-passos">${['Lembrar', 'Entender', 'Usar', 'Automatizar'].map((n, i) => `<span style="--d:${32 + i * 1.6}s">${n}</span>`).join('')}</div>`,
  cartas: () => ['house|casa', 'learn|aprender', 'enjoy|aproveitar'].map((p, i) => { const [en, pt] = p.split('|');
    return `<div class="ga-carta" style="--d:${1.5 + i * 3}s"><b>${en}</b><b>${pt}</b></div>`; }).join(''),
  dias: () => `<div class="ga-plano">${[['1 dia', 12], ['3 dias', 28], ['1 semana', 52], ['1 mês', 100]].map(([n, p], i) => `<div><span>${n}</span><i style="--w:${p}%;--d:${16 + i * 2.5}s"></i></div>`).join('')}</div>`,
  texto: () => `<p class="ga-txt">${'I like to walk in the park on sunny mornings with my dog'.split(' ').map((w, i) => `<span class="${w === 'sunny' ? 'nova' : ''}" style="--d:${3 + i * 0.5}s">${w}</span>`).join(' ')}</p><p class="ga-nota" style="--d:25s">sunny = ensolarado</p>`,
  ouvir: () => '<div class="ga-fone">🎧</div><div class="ga-ondas"><i></i><i></i><i></i></div>',
  chat: () => '<div class="ga-chat"><p class="ai" style="--d:2s">How was your weekend?</p><p class="eu" style="--d:5s">I go to the beach.</p><p class="ai" style="--d:9s">Nice! Who did you go with?</p></div>',
  noticing: () => '<div class="ga-chat"><p class="eu" style="--d:4s">I <s>go</s> to the beach.</p><p class="fix" style="--d:14s">✓ I <b>went</b> to the beach.</p><p class="ga-nota" style="--d:16s">passado de go: went</p></div>',
  eco: () => `<div class="ga-eco">${[19, 22, 25].map(d => `<p style="--d:${d}s">Nice to meet you.</p>`).join('')}<p class="ga-nota" style="--d:30s">🎙️ 92% parecido</p></div>`,
  agenda: () => `<ul class="ga-agenda">${['🔁 Revisar 12 palavras', '📘 Aula: Was e Were', '📖 Ler um texto do seu nível', '💬 Conversa: no restaurante', '🗣️ Repetir frases'].map((n, i) => `<li style="--d:${11 + i * 1.5}s">${n}</li>`).join('')}</ul>`,
  nivel: () => '<div class="ga-nivel"><b style="--d:1s">A2</b><i style="--d:18s">→</i><b class="novo" style="--d:24s">B1</b></div>',
  plano: () => `<div class="ga-plano">${[['Lembrar', 15], ['Entender', 50], ['Usar', 20], ['Automatizar', 15]].map(([n, p], i) => `<div><span>${n}</span><i style="--w:${p * 1.8}%;--d:${17 + i * 1.2}s"></i></div>`).join('')}</div>`,
};

const GA = { i: 0, tocando: false, audio: new Audio(), timer: null };
function gaCena(i) {
  GA.i = i; const c = CENAS[i], box = $('gaPalco');
  box.innerHTML = `<div class="ga-cena cena-${c.v}"><img class="ga-doxie" src="${DX(c.pose)}" alt=""><div class="ga-lado"><h3>${c.t}</h3>${c.sub ? `<small>${c.sub}</small>` : ''}<div class="ga-vis">${VISUAL[c.v]()}</div></div></div>`;
  $('gaDef').textContent = c.def; $('gaLeg').textContent = c.fala;
  $('gaPontos').innerHTML = CENAS.map((_, k) => `<button data-ga="${k}" class="${k === i ? 'on' : ''}" aria-label="Parte ${k + 1}"></button>`).join('');
  $('gaFim').hidden = i !== CENAS.length - 1;
  if (GA.tocando) gaFala();
}
function gaFala() {
  clearTimeout(GA.timer); const i = GA.i;
  const segue = () => { if (GA.tocando && GA.i === i) i < CENAS.length - 1 ? GA.timer = setTimeout(() => gaCena(i + 1), 2000) : gaPara(); }; // pausa entre as partes para a ideia assentar
  GA.audio.onended = segue;
  GA.audio.onerror = () => { GA.timer = setTimeout(segue, CENAS[i].fala.split(' ').length * 380); }; // sem o MP3: tempo de leitura
  GA.audio.src = `audio/guia/c${i}.mp3`; GA.audio.play().catch(() => {});
}
function gaToca() { player.pause(); speechSynthesis.cancel(); GA.tocando = true; $('gAnim').classList.add('rodando'); $('gaPlay').textContent = '❚❚'; $('gaPlay').setAttribute('aria-label', 'Pausar'); gaFala(); }
function gaPara() { GA.tocando = false; clearTimeout(GA.timer); GA.audio.pause(); $('gaPlay').textContent = '▶'; $('gaPlay').setAttribute('aria-label', 'Assistir'); }

$('gAnim').innerHTML = `<div class="ga">
  <div id="gaPalco" class="ga-palco" aria-live="polite"></div>
  <button id="gaCapa" class="ga-capa"><span>▶</span>Assistir a explicação <small>4 minutos, com narração. Dá para pausar e voltar.</small></button>
  <p id="gaDef" class="ga-def"></p>
  <p id="gaLeg" class="ga-leg"></p>
  <div class="ga-ctrl"><button id="gaPlay" aria-label="Assistir">▶</button><div id="gaPontos" class="ga-pontos"></div>
    <button id="gaFim" class="primary" hidden>Começar o estudo guiado</button></div>
</div>`;
$('gaCapa').onclick = () => { $('gaCapa').hidden = true; gaCena(0); gaToca(); };
$('gaPlay').onclick = () => {
  $('gaCapa').hidden = true;
  if (GA.tocando) return gaPara();
  if (GA.i === CENAS.length - 1 && GA.audio.ended) gaCena(0); // terminou: assiste de novo do começo
  gaToca();
};
$('gaPontos').onclick = e => { const k = e.target.dataset.ga; if (k !== undefined) { $('gaCapa').hidden = true; gaCena(+k); } };
$('gaFim').onclick = () => { gaPara(); comecaGuiado(); };
// sair do Guia pausa a narração
document.querySelectorAll('nav.tabs button').forEach(b => b.addEventListener('click', () => b.dataset.v !== 'vGuia' && gaPara()));
gaCena(0);
