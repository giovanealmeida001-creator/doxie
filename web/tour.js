// Tour das ferramentas: abre o menu e destaca cada aba com uma explicação curta do Doxie.
// Aparece sozinho na primeira vez que a pessoa abre o app; depois, pelo botão "Conhecer as ferramentas" no Guia.
const TOUR = [
  [null, 'abertura', 'Bem-vindo ao Doxie!', 'Eu sou o Doxie, e vou te mostrar cada ferramenta do app, uma de cada vez. Todas ficam neste menu, que abre pelo botão ☰ lá em cima.'],
  ['vGuia', 'farejando', 'Guia', 'A sua página inicial. Você escolhe o seu nível e quanto tempo quer estudar por dia. Eu escolho as matérias de hoje e te levo de uma para a outra. Aqui também ficam a explicação do método e a avaliação para subir de nível.'],
  ['vStart', 'feliz', 'Primeiros passos', 'Lições curtinhas, em forma de jogo, para quem está começando do zero.'],
  ['vLib', 'lendo', 'Biblioteca', 'Textos do A1 ao C2, com narração e imagens. Toque numa palavra para ver a tradução e guardá-la para revisar depois. Dá para importar um PDF também.'],
  ['vGram', 'lendo', 'Gramática', 'Aulas animadas e narradas em português, com exercícios no meio. Uma ideia de cada vez.'],
  ['vSubs', 'feliz', 'Legendas', 'Só no computador: assista a qualquer vídeo ou filme com legenda em inglês por cima, e clique nas palavras para traduzir. Embaixo ficam filmes recomendados para o seu nível.'],
  ['vFalar', 'feliz', 'Falar', 'Converse comigo por voz ou por escrito, em situações do dia a dia, e eu corrijo os seus erros. Em "Repetir frases", você treina a pronúncia imitando o áudio. Precisa de uma chave grátis do Gemini: a aba Chave da IA ensina a pegar.'],
  ['vVocab', 'farejando', 'Vocabulário', 'Todas as palavras e frases que você guardou, com a tradução e o lugar de onde vieram.'],
  ['vReview', 'confuso', 'Revisar', 'Os cartões do dia: tente lembrar o significado antes de virar. Eu calculo quando cada palavra volta. O número no ícone mostra quantas faltam hoje.'],
  ['vLook', 'feliz', 'Aparência', 'Tema claro ou escuro, cor, tamanho e tipo de letra, do jeito que for mais confortável para ler.'],
  ['ajBtn', 'feliz', 'Tire dúvidas comigo', 'Este botão redondo me chama para responder dúvidas de inglês a qualquer hora. Ele aparece depois que você coloca a chave do Gemini na aba Chave da IA.'],
  [null, 'comemorando', 'Pronto!', 'Para começar, aperte "Começar o estudo guiado" no Guia, e eu cuido do resto. Você pode rever este tour quando quiser, pelo botão "Conhecer as ferramentas do app", no Guia.'],
].map(p => p[0] !== 'vSubs' || isPC ? p : ['vSubs', 'feliz', 'Filmes', 'Filmes para assistir em inglês, separados por gênero e pelo seu nível. Marque ✅ os que você já viu e adicione os seus.']); // no celular a aba Legendas vira Filmes (filmes.js)
const TR = { i: 0 };
function tourPasso(i) {
  TR.i = i; const [v, pose, t, txt] = TOUR[i];
  document.querySelectorAll('.tour-alvo').forEach(e => e.classList.remove('tour-alvo'));
  const alvo = v === 'ajBtn' ? $('ajBtn') : v && document.querySelector(`nav.tabs [data-v="${v}"]`);
  menu(v !== 'ajBtn' && i < TOUR.length - 1); // o menu fica aberto enquanto mostra as abas
  if (alvo) { alvo.classList.add('tour-alvo'); alvo.scrollIntoView({ block: 'nearest' }); }
  if (v === 'ajBtn') $('ajBtn').dataset.tour = $('ajBtn').hidden ? 'mostra' : '', $('ajBtn').hidden = false; // mostra o botão só durante o tour
  const el = $('tourBox');
  el.innerHTML = `<img src="${DX(pose)}" alt=""><div><small>${i + 1} de ${TOUR.length}</small><h2 id="tourT">${t}</h2><p>${txt}</p>
    <div class="tourbt">${i ? '<button data-tr="-1">Voltar</button>' : ''}<button class="primary" data-tr="1">${i === TOUR.length - 1 ? 'Começar' : 'Próximo'}</button>
    ${i < TOUR.length - 1 ? '<button class="tourpula" data-tr="x">Pular o tour</button>' : ''}</div></div>`;
  el.hidden = false; el.classList.toggle('lado-aj', v === 'ajBtn');
  el.querySelector('.primary').focus();
}
function tourFim() {
  $('tourBox').hidden = true; menu(false);
  document.querySelectorAll('.tour-alvo').forEach(e => e.classList.remove('tour-alvo'));
  if ($('ajBtn').dataset.tour === 'mostra') { $('ajBtn').hidden = true; $('ajBtn').dataset.tour = ''; }
  st.tourVisto = true; save(); show('vGuia'); scrollTo(0, 0);
}
const tourBox = document.createElement('div');
tourBox.id = 'tourBox'; tourBox.className = 'tourbox'; tourBox.hidden = true;
tourBox.setAttribute('role', 'dialog'); tourBox.setAttribute('aria-labelledby', 'tourT');
document.body.append(tourBox);
tourBox.onclick = e => {
  const a = e.target.closest('[data-tr]')?.dataset.tr; if (!a) return;
  if (a === 'x') return tourFim();
  const n = TR.i + +a;
  if (n >= TOUR.length) return tourFim();
  if (n >= 0) { if ($('ajBtn').dataset.tour === 'mostra') { $('ajBtn').hidden = true; $('ajBtn').dataset.tour = ''; } tourPasso(n); }
};
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('tourBox').hidden) tourFim(); });
$('tourBtn').onclick = () => tourPasso(0);
// primeira vez no app (sem nenhum estudo salvo): o tour abre sozinho, depois da tela de abertura
if (!st.tourVisto && !Object.keys(st.hist || {}).length && !Object.keys(st.tempo || {}).length) setTimeout(() => tourPasso(0), 1800);
