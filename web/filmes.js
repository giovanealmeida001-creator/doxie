// Filmes recomendados para assistir em inglês, por gênero e pelo nível de inglês que o filme pede
// (ritmo da fala, vocabulário, sotaques). A pessoa marca ✅ o que já viu e adiciona filmes que escolheu.
// No PC fica na aba Legendas, abaixo do player; no celular a aba aparece só com os filmes (legenda ao vivo é só no PC).
// Nível = o mínimo para aproveitar com legenda em inglês. A1 quase não tem filme: os de pouca fala contam como A1.
const FILMES = {
  acao: ['💥 Ação', [
    ['Mad Max: Fury Road', 2015, 'A2'], ['John Wick', 2014, 'A2'], ['Top Gun: Maverick', 2022, 'B1'], ['Spider-Man', 2002, 'B1'],
    ['The Avengers', 2012, 'B1'], ['Iron Man', 2008, 'B1'], ['Wonder Woman', 2017, 'B1'], ['Speed', 1994, 'B1'],
    ['Terminator 2: Judgment Day', 1991, 'B1'], ['The Bourne Identity', 2002, 'B1'], ['Captain America: The Winter Soldier', 2014, 'B1'], ['Fast Five', 2011, 'B1'],
    ['Black Panther', 2018, 'B2'], ['Mission: Impossible – Fallout', 2018, 'B2'], ['The Dark Knight', 2008, 'B2'], ['Die Hard', 1988, 'B2'],
    ['Gladiator', 2000, 'B2'], ['The Matrix', 1999, 'B2'], ['Casino Royale', 2006, 'B2'], ['Kingsman: The Secret Service', 2014, 'C1']]],
  comedia: ['😂 Comédia', [
    ['Home Alone', 1990, 'A2'], ['Elf', 2003, 'A2'], ['Night at the Museum', 2006, 'A2'], ['Paddington 2', 2017, 'A2'],
    ['Mrs. Doubtfire', 1993, 'B1'], ['The Mask', 1994, 'B1'], ['Liar Liar', 1997, 'B1'], ['School of Rock', 2003, 'B1'],
    ['Legally Blonde', 2001, 'B1'], ['Groundhog Day', 1993, 'B1'], ['Jumanji: Welcome to the Jungle', 2017, 'B1'], ['The Intern', 2015, 'B1'],
    ['Mean Girls', 2004, 'B2'], ['The Devil Wears Prada', 2006, 'B2'], ['The Hangover', 2009, 'B2'], ['Crazy Rich Asians', 2018, 'B2'],
    ['21 Jump Street', 2012, 'B2'], ["Ferris Bueller's Day Off", 1986, 'B2'], ['Superbad', 2007, 'C1'], ['Hot Fuzz', 2007, 'C1']]],
  drama: ['🎭 Drama', [
    ['Wonder', 2017, 'A2'], ['Forrest Gump', 1994, 'B1'], ['The Pursuit of Happyness', 2006, 'B1'], ['The Blind Side', 2009, 'B1'],
    ['CODA', 2021, 'B1'], ['Rocky', 1976, 'B1'], ['Lion', 2016, 'B1'], ['The Shawshank Redemption', 1994, 'B2'],
    ['Dead Poets Society', 1989, 'B2'], ['Hidden Figures', 2016, 'B2'], ["The King's Speech", 2010, 'B2'], ['Whiplash', 2014, 'B2'],
    ['Green Book', 2018, 'B2'], ['The Theory of Everything', 2014, 'B2'], ['Little Women', 2019, 'B2'], ['The Help', 2011, 'B2'],
    ['Good Will Hunting', 1997, 'C1'], ['A Beautiful Mind', 2001, 'C1'], ['12 Angry Men', 1957, 'C1'], ['The Social Network', 2010, 'C2']]],
  terror: ['👻 Terror', [
    ['A Quiet Place', 2018, 'A1'], ["Don't Breathe", 2016, 'A2'], ['The Conjuring', 2013, 'B1'], ['The Sixth Sense', 1999, 'B1'],
    ['Insidious', 2010, 'B1'], ['Annabelle', 2014, 'B1'], ['Halloween', 1978, 'B1'], ['The Ring', 2002, 'B1'],
    ['M3GAN', 2022, 'B1'], ['Get Out', 2017, 'B2'], ['It', 2017, 'B2'], ['Us', 2019, 'B2'],
    ['The Others', 2001, 'B2'], ['Scream', 1996, 'B2'], ['The Shining', 1980, 'B2'], ['Psycho', 1960, 'B2'],
    ['Smile', 2022, 'B2'], ['Barbarian', 2022, 'B2'], ['The Babadook', 2014, 'B2'], ['Hereditary', 2018, 'C1']]],
  suspense: ['🔍 Suspense', [
    ['Run', 2020, 'A2'], ['Searching', 2018, 'B1'], ['Panic Room', 2002, 'B1'], ['Phone Booth', 2002, 'B1'],
    ['Inception', 2010, 'B2'], ['Shutter Island', 2010, 'B2'], ['Prisoners', 2013, 'B2'], ['Rear Window', 1954, 'B2'],
    ['The Prestige', 2006, 'B2'], ['The Girl on the Train', 2016, 'B2'], ['Split', 2016, 'B2'], ['Knives Out', 2019, 'C1'],
    ['Glass Onion', 2022, 'C1'], ['Gone Girl', 2014, 'C1'], ['The Silence of the Lambs', 1991, 'C1'], ['Se7en', 1995, 'C1'],
    ['Memento', 2000, 'C1'], ['Nightcrawler', 2014, 'C1'], ['Zodiac', 2007, 'C2'], ['The Usual Suspects', 1995, 'C2']]],
  ficcao: ['🚀 Ficção científica', [
    ['Gravity', 2013, 'A2'], ['E.T. the Extra-Terrestrial', 1982, 'A2'], ['Back to the Future', 1985, 'B1'], ['Avatar', 2009, 'B1'],
    ['Star Wars: A New Hope', 1977, 'B1'], ['Jurassic Park', 1993, 'B1'], ['Ready Player One', 2018, 'B1'], ['Independence Day', 1996, 'B1'],
    ['Men in Black', 1997, 'B1'], ['I, Robot', 2004, 'B1'], ['Interstellar', 2014, 'B2'], ['The Martian', 2015, 'B2'],
    ['Her', 2013, 'B2'], ['Blade Runner 2049', 2017, 'B2'], ['Dune', 2021, 'B2'], ['Minority Report', 2002, 'B2'],
    ['Looper', 2012, 'B2'], ['Arrival', 2016, 'C1'], ['Ex Machina', 2014, 'C1'], ['Everything Everywhere All at Once', 2022, 'C1']]],
  animacao: ['🧸 Animação', [
    ['WALL-E', 2008, 'A1'], ['Shaun the Sheep Movie', 2015, 'A1'], ['Toy Story', 1995, 'A2'], ['Finding Nemo', 2003, 'A2'],
    ['Up', 2009, 'A2'], ['Frozen', 2013, 'A2'], ['Moana', 2016, 'A2'], ['Coco', 2017, 'A2'],
    ['Inside Out', 2015, 'A2'], ['The Lion King', 1994, 'A2'], ['Monsters, Inc.', 2001, 'A2'], ['Despicable Me', 2010, 'A2'],
    ['Kung Fu Panda', 2008, 'A2'], ['Encanto', 2021, 'A2'], ['Zootopia', 2016, 'B1'], ['Shrek', 2001, 'B1'],
    ['Ratatouille', 2007, 'B1'], ['The Incredibles', 2004, 'B1'], ['How to Train Your Dragon', 2010, 'B1'], ['Spider-Man: Into the Spider-Verse', 2018, 'B2']]],
  romance: ['💕 Romance', [
    ['To All the Boys I\'ve Loved Before', 2018, 'A2'], ['The Notebook', 2004, 'B1'], ['La La Land', 2016, 'B1'], ['Titanic', 1997, 'B1'],
    ['The Fault in Our Stars', 2014, 'B1'], ['Me Before You', 2016, 'B1'], ['Pretty Woman', 1990, 'B1'], ['Sleepless in Seattle', 1993, 'B1'],
    ['Ghost', 1990, 'B1'], ['The Proposal', 2009, 'B1'], ['Past Lives', 2023, 'B1'], ['Notting Hill', 1999, 'B2'],
    ['About Time', 2013, 'B2'], ['Love Actually', 2003, 'B2'], ['500 Days of Summer', 2009, 'B2'], ['A Star Is Born', 2018, 'B2'],
    ['10 Things I Hate About You', 1999, 'B2'], ['Pride & Prejudice', 2005, 'C1'], ['When Harry Met Sally...', 1989, 'C1'], ['Before Sunrise', 1995, 'C1']]],
  aventura: ['🗺️ Aventura e fantasia', [
    ['The Wizard of Oz', 1939, 'A2'], ['Charlie and the Chocolate Factory', 2005, 'A2'], ['Paddington', 2014, 'A2'], ['The NeverEnding Story', 1984, 'A2'],
    ["Harry Potter and the Sorcerer's Stone", 2001, 'B1'], ['Raiders of the Lost Ark', 1981, 'B1'], ['Jumanji', 1995, 'B1'], ['Alice in Wonderland', 2010, 'B1'],
    ['Hook', 1991, 'B1'], ['The Chronicles of Narnia: The Lion, the Witch and the Wardrobe', 2005, 'B1'], ['The Lord of the Rings: The Fellowship of the Ring', 2001, 'B2'], ['Pirates of the Caribbean: The Curse of the Black Pearl', 2003, 'B2'],
    ['The Princess Bride', 1987, 'B2'], ['Life of Pi', 2012, 'B2'], ['The Hobbit: An Unexpected Journey', 2012, 'B2'], ['Fantastic Beasts and Where to Find Them', 2016, 'B2'],
    ['Big Fish', 2003, 'B2'], ['The Goonies', 1985, 'B2'], ['Stardust', 2007, 'B2'], ['Enola Holmes', 2020, 'B2']]],
};
const FN = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const fId = t => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
{ const ids = Object.values(FILMES).flatMap(([, l]) => l.map(f => fId(f[0])));
  console.assert(new Set(ids).size === ids.length, 'filme repetido nas listas');
  console.assert(Object.values(FILMES).every(([, l]) => l.length === 20 && l.every(f => FN.includes(f[2]))), 'cada gênero com 20 filmes e nível válido'); }

const FM = { g: 'acao', todos: false };
const fData = () => (st.filmes ||= { vi: {}, meus: [] });
// "até o meu nível": filmes do nível da pessoa para baixo (no A1, até A2, porque quase nada é A1)
const fNivel = () => FN.includes(st.level) ? st.level : 'B1'; // igual ao nivelDe() do plano.js, que carrega depois
const fCabe = n => FN.indexOf(n) <= Math.max(FN.indexOf(fNivel()), 1);

function renderFilmes() {
  const box = $('fmBox'); if (!box) return;
  const d = fData(), [, lista] = FILMES[FM.g] || [null, []], nv = fNivel();
  const vis = lista.filter(f => FM.todos || fCabe(f[2]));
  const vistos = Object.values(FILMES).flatMap(([, l]) => l).filter(f => d.vi[fId(f[0])]).length + d.meus.filter(m => m.vi).length;
  box.innerHTML = `<p class="vdhint">Assista com <b>áudio e legenda em inglês</b>. O nível ao lado de cada filme diz quanto inglês ele pede: comece pelos do seu nível (<b>${nv}</b>) e suba aos poucos. ✅ marca o que você já viu. <span class="fmconta">🍿 ${vistos} assistido${vistos === 1 ? '' : 's'}</span></p>
    <div class="fmgen" role="tablist">${Object.entries(FILMES).map(([k, [n]]) => `<button role="tab" data-fg="${k}" class="${k === FM.g ? 'on' : ''}" aria-selected="${k === FM.g}">${n}</button>`).join('')}<button role="tab" data-fg="meus" class="${FM.g === 'meus' ? 'on' : ''}">⭐ Meus filmes</button></div>
    ${FM.g === 'meus' ? fMeus(d) : `<label class="gptoggle"><input type="checkbox" id="fmTodos" ${FM.todos ? 'checked' : ''}> Mostrar também os mais difíceis que o meu nível</label>
    <ul class="fmlista">${vis.map(([t, a, n]) => { const id = fId(t);
      return `<li class="${d.vi[id] ? 'vi' : ''}"><label><input type="checkbox" data-fv="${id}" ${d.vi[id] ? 'checked' : ''} aria-label="Já assisti ${esc(t)}"><span class="fmok" aria-hidden="true">✅</span>
        <span class="fmt"><b lang="en">${esc(t)}</b><small>${a}</small></span><span class="fmnv fn-${n}" title="nível de inglês">${n}</span></label></li>`; }).join('')}</ul>
    ${vis.length < lista.length ? `<p class="muted">${lista.length - vis.length} filme(s) deste gênero pedem um inglês acima do seu nível.</p>` : ''}`}`;
}
function fMeus(d) {
  return `<form id="fmAdd" class="fmadd"><input id="fmNome" maxlength="80" required placeholder="Nome do filme ou série" aria-label="Nome do filme ou série">
      <select id="fmNivel" aria-label="Nível de inglês">${FN.map(n => `<option ${n === fNivel() ? 'selected' : ''}>${n}</option>`).join('')}</select><button class="primary">➕ Adicionar</button></form>
    ${d.meus.length ? `<ul class="fmlista">${d.meus.map((m, i) => `<li class="${m.vi ? 'vi' : ''}"><label><input type="checkbox" data-fm="${i}" ${m.vi ? 'checked' : ''} aria-label="Já assisti ${esc(m.t)}"><span class="fmok" aria-hidden="true">✅</span>
      <span class="fmt"><b>${esc(m.t)}</b></span><span class="fmnv fn-${m.n}">${m.n}</span></label><button class="fmdel" data-fdel="${i}" aria-label="Tirar ${esc(m.t)} da lista">🗑</button></li>`).join('')}</ul>`
      : '<p class="muted">Adicione aqui os filmes e séries que você escolheu para assistir em inglês.</p>'}`;
}

$('fmBox')?.addEventListener('click', e => {
  const g = e.target.closest('[data-fg]'); if (g) { FM.g = g.dataset.fg; return renderFilmes(); }
  const del = e.target.closest('[data-fdel]'); if (del) { fData().meus.splice(+del.dataset.fdel, 1); save(); renderFilmes(); }
});
$('fmBox')?.addEventListener('change', e => {
  const d = fData(), t = e.target;
  if (t.id === 'fmTodos') { FM.todos = t.checked; return renderFilmes(); }
  if (t.dataset.fv) { t.checked ? d.vi[t.dataset.fv] = 1 : delete d.vi[t.dataset.fv]; save(); renderFilmes(); }
  if (t.dataset.fm) { d.meus[+t.dataset.fm].vi = t.checked; save(); renderFilmes(); }
});
$('fmBox')?.addEventListener('submit', e => {
  e.preventDefault(); const nome = $('fmNome').value.trim(); if (!nome) return;
  fData().meus.unshift({ t: nome.slice(0, 80), n: $('fmNivel').value, vi: false }); save(); renderFilmes();
});

// Celular: a aba aparece com o nome Filmes e só com as recomendações
if (!isPC) {
  const b = document.querySelector('nav.tabs [data-v="vSubs"]');
  b.hidden = false; b.lastChild.textContent = 'Filmes';
  document.querySelectorAll('#vSubs > :not(#fmSec)').forEach(el => el.hidden = true);
}
renderFilmes();
