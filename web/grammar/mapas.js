// Mapas mentais das aulas de gramática: resumo para relembrar sem rever a aula inteira.
// Formato: id da aula → { e: emoji do centro, r: [[galho, regra em português, [exemplos em inglês]]], cuidado: o erro mais comum }
const MAPAS = {
  'num-0-20': { e: '🔢', r: [
    ['0 a 10', 'Os números básicos, decore como uma música.', ['zero, one, two, three, four, five', 'six, seven, eight, nine, ten']],
    ['11 e 12', 'Têm nome próprio, não seguem regra.', ['eleven, twelve']],
    ['13 a 19', 'Terminam em -teen.', ['thirteen, fourteen, fifteen', 'sixteen, seventeen, eighteen, nineteen']],
    ['20', 'O começo das dezenas.', ['twenty']]],
    cuidado: 'Thirteen e fifteen mudam a raiz: não é "threeteen" nem "fiveteen".' },
  'num-tens': { e: '💯', r: [
    ['Dezenas', 'Terminam em -ty.', ['twenty, thirty, forty, fifty', 'sixty, seventy, eighty, ninety']],
    ['Dezena + unidade', 'Com hífen, sem "e".', ['twenty-one', 'forty-five', 'ninety-nine']],
    ['Cem', 'Sempre com "one" ou "a".', ['one hundred', 'a hundred']]],
    cuidado: 'Forty não tem "u" (não é "fourty"). -teen tem a força no fim (fifTEEN), -ty no começo (FIFty).' },
  'num-big': { e: '🏦', r: [
    ['Centenas', 'Número + hundred, sem plural.', ['two hundred', 'three hundred and ten']],
    ['Mil', 'Thousand, também sem plural.', ['five thousand', '2,500: two thousand five hundred']],
    ['Milhão e bilhão', 'Million e billion.', ['one million', 'a billion']],
    ['Vírgula e ponto', 'Em inglês a vírgula separa os milhares e o ponto separa os decimais.', ['1,000 = mil', '2.5 = dois e meio']]],
    cuidado: 'Não se diz "two hundreds" nem "five thousands": o número já mostra o plural.' },
  'num-ordinals': { e: '🥇', r: [
    ['Os três especiais', 'Primeiro, segundo e terceiro têm forma própria.', ['first (1st)', 'second (2nd)', 'third (3rd)']],
    ['O resto', 'Número + -th.', ['fourth, fifth, sixth', 'tenth, twentieth']],
    ['Compostos', 'Só a última parte vira ordinal.', ['twenty-first', 'thirty-second']],
    ['Onde se usa', 'Datas, andares e posições.', ['the third floor', 'May 1st']]],
    cuidado: 'Fifth, ninth e twelfth mudam a grafia: five → fifth, nine → ninth, twelve → twelfth.' },
  'num-time-money': { e: '⏰', r: [
    ['Horas', 'Hora + minutos, ou past/to.', ["It's three thirty.", "It's half past three.", "It's a quarter to six."]],
    ['Preços', 'Dólares e centavos, a moeda vem antes ao escrever.', ['$4.99: four ninety-nine', '£10: ten pounds']],
    ['Telefones', 'Dígito por dígito; o 0 vira "oh".', ['five-five-five, oh-one-two-three']]],
    cuidado: 'Am é da meia-noite ao meio-dia, pm do meio-dia à meia-noite. "Twelve pm" é meio-dia.' },
  'cal-days': { e: '📅', r: [
    ['Os sete dias', 'Sempre com letra maiúscula.', ['Monday, Tuesday, Wednesday', 'Thursday, Friday, Saturday, Sunday']],
    ['Preposição', 'Dia da semana usa on.', ['on Monday', 'on Friday night']],
    ['Fim de semana', 'Weekend; os outros dias são weekdays.', ['on the weekend', 'every weekday']]],
    cuidado: 'Wednesday se fala "uénz-dei": o primeiro "d" é mudo.' },
  'cal-months': { e: '🗓️', r: [
    ['Meses', 'Com maiúscula, usam in.', ['in January', 'in July']],
    ['Estações', 'Spring, summer, fall (ou autumn), winter.', ['in the summer', 'in winter']],
    ['Datas', 'Ordinal no dia; nos EUA o mês vem primeiro.', ['May 5th', '05/10 = 10 de maio nos EUA']]],
    cuidado: 'Data com dia exato usa on: "on May 5th". Só o mês usa in: "in May".' },
  'cal-day-parts': { e: '🌅', r: [
    ['Partes do dia', 'In the + parte do dia.', ['in the morning', 'in the afternoon', 'in the evening']],
    ['Noite', 'At night é a noite em geral.', ['I sleep at night.']],
    ['Cumprimentos', 'Good + parte do dia.', ['Good morning!', 'Good evening!']]],
    cuidado: '"Good night" é despedida, só para ir dormir ou ir embora; para chegar de noite é "Good evening".' },

  'to-be': { e: '🧍', r: [
    ['Formas', 'Cada pessoa tem a sua.', ['I am', 'you / we / they are', 'he / she / it is']],
    ['Contrações', 'Na fala, quase sempre juntas.', ["I'm", "you're", "she's", "it's"]],
    ['Para quê', 'Ser ou estar: nome, idade, profissão, lugar, sentimento.', ["I'm 25.", "She's a doctor.", "We're at home."]]],
    cuidado: 'Idade usa to be: "I am 25", não "I have 25".' },
  'to-be-not-questions': { e: '❓', r: [
    ['Negar', 'Not depois do verbo.', ["I'm not tired.", "He isn't here.", "They aren't ready."]],
    ['Perguntar', 'O verbo vai para a frente.', ['Are you OK?', 'Is she your sister?']],
    ['Resposta curta', 'Sim ou não + verbo.', ['Yes, I am.', "No, she isn't."]]],
    cuidado: 'Não existe "amn\'t": é "I\'m not".' },
  'articles': { e: '🍎', r: [
    ['A', 'Um/uma, antes de som de consoante.', ['a car', 'a university']],
    ['An', 'Um/uma, antes de som de vogal.', ['an apple', 'an hour']],
    ['The', 'O/a/os/as: algo específico ou já falado.', ['the sun', 'the book I told you about']],
    ['Sem artigo', 'Coisas em geral e plurais em geral.', ['I like dogs.', 'Life is good.']]],
    cuidado: 'Vale o SOM, não a letra: "an hour" (h mudo), "a university" (soa "iu").' },
  'plurals-this-that': { e: '👉', r: [
    ['Plural', 'Quase sempre + s; -es depois de s, x, ch, sh.', ['cats', 'boxes', 'watches']],
    ['Irregulares', 'Mudam a palavra.', ['man → men', 'child → children', 'person → people']],
    ['Perto', 'This (um), these (vários).', ['this book', 'these books']],
    ['Longe', 'That (um), those (vários).', ['that car', 'those cars']]],
    cuidado: '"People" já é plural: "people are", nunca "peoples is".' },
  'present-simple-vs-continuous': { e: '🔄', r: [
    ['Present Simple', 'Rotina, hábito e verdades.', ['I work every day.', 'She lives in Rio.']],
    ['He/she/it', 'O verbo ganha -s.', ['He works.', 'She watches TV.']],
    ['Present Continuous', 'Acontecendo agora: am/is/are + -ing.', ["I'm working now.", "She's watching TV."]],
    ['Palavras-pista', 'Simple: always, every day. Continuous: now, right now.', ['every Monday', 'at the moment']]],
    cuidado: 'Verbos de sentimento e opinião quase nunca vão para -ing: "I like it", não "I\'m liking it".' },
  'do-does': { e: '🙋', r: [
    ['Perguntar', 'Do/does antes do sujeito.', ['Do you work?', 'Does she like coffee?']],
    ['Negar', "Don't/doesn't antes do verbo.", ["I don't know.", "He doesn't eat meat."]],
    ['Does já leva o -s', 'Com does, o verbo volta ao normal.', ['Does he play?', "He doesn't play."]]],
    cuidado: 'Nunca "does he plays" nem "he doesn\'t plays": o -s fica só no does.' },
  'there-is-are': { e: '📦', r: [
    ['There is', 'Existe/tem uma coisa.', ["There's a cat on the bed."]],
    ['There are', 'Existem/tem várias.', ['There are two banks here.']],
    ['Negar e perguntar', "Isn't/aren't; o verbo vai para a frente.", ["There isn't any milk.", 'Is there a bus?']]],
    cuidado: '"Tem" de existir é there is, não "have": "There is a problem", não "Have a problem".' },
  'can': { e: '💪', r: [
    ['Habilidade', 'Saber/conseguir fazer.', ['I can swim.', 'She can speak French.']],
    ['Permissão e pedido', 'Pode? / Posso?', ['Can I sit here?', 'Can you help me?']],
    ['Negar', "Can't (cannot).", ["I can't drive."]]],
    cuidado: 'Depois de can o verbo vem puro: "she can swim", nunca "can to swim" ou "cans".' },
  'possessives': { e: '🎒', r: [
    ['Adjetivos', 'Antes do substantivo.', ['my, your, his, her', 'its, our, their']],
    ["O 's", "Dono + 's + coisa.", ["Maria's car", "my brother's phone"]],
    ['Plural com s', "Só o apóstrofo.", ["my parents' house"]]],
    cuidado: 'His é dele e her é dela: concorda com o dono, não com a coisa. "Its" (dele, coisa) não tem apóstrofo; "it\'s" é "it is".' },
  'in-on-under': { e: '📍', r: [
    ['In', 'Dentro.', ['in the box', 'in the car']],
    ['On', 'Em cima, encostado.', ['on the table', 'on the wall']],
    ['Under', 'Embaixo.', ['under the bed']],
    ['Next to', 'Ao lado.', ['next to the door']]],
    cuidado: 'Ônibus, trem e avião usam on: "on the bus". Carro e táxi usam in: "in the car".' },

  'was-were': { e: '⏪', r: [
    ['Was', 'I, he, she, it.', ['I was tired.', 'It was cold.']],
    ['Were', 'You, we, they.', ['They were at home.', 'You were right.']],
    ['Negar e perguntar', "Wasn't/weren't; o verbo vai para a frente.", ["She wasn't there.", 'Were you busy?']]],
    cuidado: 'É o passado do to be: serve para "era/estava/foi". "I was born in 1990" é "eu nasci".' },
  'past-regular': { e: '✅', r: [
    ['Regra', 'Verbo + -ed, igual para todas as pessoas.', ['I worked.', 'She worked.']],
    ['Grafia', 'Termina em e: só -d. Consoante + y: -ied.', ['live → lived', 'study → studied']],
    ['Três sons', '/t/, /d/ ou /id/ (este só depois de t e d).', ['walked (t)', 'played (d)', 'wanted (id)']]],
    cuidado: 'O -ed quase nunca vira sílaba: "worked" é "uórkt", não "uórked".' },
  'past-irregular': { e: '🦹', r: [
    ['Os mais usados', 'Têm forma própria, decore aos poucos.', ['go → went', 'have → had', 'see → saw']],
    ['Mais alguns', '', ['make → made', 'get → got', 'say → said', 'take → took']],
    ['Mesma forma', 'Igual para todas as pessoas.', ['I went', 'they went']]],
    cuidado: 'Com did e didn\'t o verbo volta ao normal: "Did you go?", não "Did you went?".' },
  'did': { e: '🕵️', r: [
    ['Perguntar', 'Did + sujeito + verbo normal.', ['Did you sleep well?']],
    ['Negar', "Didn't + verbo normal.", ["I didn't see it."]],
    ['Resposta curta', '', ['Yes, I did.', "No, she didn't."]]],
    cuidado: 'O did já carrega o passado: "She didn\'t go", nunca "didn\'t went".' },
  'going-to': { e: '🗺️', r: [
    ['Plano', 'Am/is/are going to + verbo.', ["I'm going to travel next month."]],
    ['Previsão com prova', 'Dá para ver que vai acontecer.', ["Look at those clouds! It's going to rain."]],
    ['Na fala', 'Gonna.', ["I'm gonna call her."]]],
    cuidado: 'Não esqueça o to be: "I am going to", não "I going to".' },
  'will': { e: '🔮', r: [
    ['Decisão na hora', 'Resolvi agora.', ["I'll get it!", "I'll have the pasta."]],
    ['Promessa e oferta', '', ["I'll call you.", "I'll help you."]],
    ['Previsão / opinião', 'Com think, probably.', ['I think it will rain.']],
    ['Negar', "Won't.", ["I won't tell anyone."]]],
    cuidado: 'Plano já decidido é going to: "I\'m going to visit my mom" (já combinei).' },
  'comparatives': { e: '📏', r: [
    ['Palavra curta', '-er than / the -est.', ['taller than', 'the tallest']],
    ['Palavra longa', 'More than / the most.', ['more expensive than', 'the most beautiful']],
    ['Irregulares', '', ['good → better → the best', 'bad → worse → the worst']],
    ['Igualdade', 'As … as.', ['as tall as my brother']]],
    cuidado: 'Nunca os dois juntos: "more taller" está errado.' },
  'much-many-some-any': { e: '🧮', r: [
    ['Many', 'Coisas que se contam.', ['many books', 'How many?']],
    ['Much', 'Coisas que não se contam.', ['much water', 'How much?']],
    ['Some', 'Frase afirmativa e oferta.', ['I have some money.', 'Would you like some tea?']],
    ['Any', 'Negação e pergunta.', ["I don't have any.", 'Do you have any questions?']]],
    cuidado: 'Money, information e advice não se contam: "much information", nunca "informations".' },
  'in-on-at-time': { e: '🕐', r: [
    ['At', 'Hora exata e momentos.', ['at 7 pm', 'at night', 'at the weekend (UK)']],
    ['On', 'Dias e datas.', ['on Monday', 'on May 5th', 'on my birthday']],
    ['In', 'Períodos maiores.', ['in July', 'in 2020', 'in the morning']]],
    cuidado: 'Com next, last, this e every não vai preposição: "next Monday", não "on next Monday".' },
  'frequency': { e: '🔁', r: [
    ['A escala', 'Do 100% ao 0%.', ['always, usually, often', 'sometimes, rarely, never']],
    ['Posição', 'Antes do verbo principal.', ['I always drink coffee.', 'She never smokes.']],
    ['Com to be', 'Depois do to be.', ["He's always late."]]],
    cuidado: 'Never já é negativo: "I never eat meat", não "I don\'t never eat".' },

  'present-perfect': { e: '🌉', r: [
    ['Forma', 'Have/has + particípio.', ["I've seen it.", "She's finished."]],
    ['Experiência', 'Na vida, sem dizer quando.', ['Have you ever been to Paris?']],
    ['Liga com o agora', 'Resultado presente.', ["I've lost my keys."]],
    ['Até agora', 'Começou e continua.', ["I've lived here for 5 years."]]],
    cuidado: 'Com tempo terminado (yesterday, in 2010, last week) não use: "I saw it yesterday".' },
  'perfect-vs-past': { e: '⚖️', r: [
    ['Past Simple', 'Quando importa: momento terminado.', ['I went to Paris in 2019.']],
    ['Present Perfect', 'Quando não importa ou ainda vale.', ["I've been to Paris."]],
    ['Conversa típica', 'Pergunta com perfect, detalhe com past.', ['Have you seen it? Yes, I saw it last week.']]],
    cuidado: 'Português usa o mesmo "fui" para os dois. Pista: tem quando terminado? Past Simple.' },
  'for-since-just-already-yet': { e: '⏳', r: [
    ['For', 'Quanto tempo dura.', ['for two years', 'for a week']],
    ['Since', 'Desde quando começou.', ['since 2020', 'since Monday']],
    ['Just e already', 'Acabou de / já (no meio da frase).', ["I've just arrived.", "She's already left."]],
    ['Yet', 'Ainda (negação) ou já (pergunta), no fim.', ["I haven't eaten yet.", 'Have you finished yet?']]],
    cuidado: 'Since vem com o ponto de partida, for com a duração: "since 9 o\'clock", "for 3 hours".' },
  'past-continuous': { e: '🎬', r: [
    ['Forma', 'Was/were + -ing.', ['I was sleeping.', 'They were talking.']],
    ['Cena de fundo', 'O que estava acontecendo.', ['At 8 pm I was having dinner.']],
    ['Interrupção', 'Longa (continuous) + curta (simple).', ['I was cooking when the phone rang.']],
    ['While', 'Duas ações longas juntas.', ['While I was reading, he was cooking.']]],
    cuidado: 'Ação curta não vai para -ing: "when the phone rang", não "was ringing".' },
  'first-conditional': { e: '☔', r: [
    ['Forma', 'If + presente, will + verbo.', ['If it rains, I will stay home.']],
    ['Uso', 'Possibilidade real no futuro.', ["If you study, you'll pass."]],
    ['Ordem livre', 'A vírgula só vai quando o if vem primeiro.', ["I'll call you if I'm late."]]],
    cuidado: 'Depois de if não vai will: "If it rains", nunca "If it will rain".' },
  'second-conditional': { e: '💭', r: [
    ['Forma', 'If + passado, would + verbo.', ['If I had money, I would travel.']],
    ['Uso', 'Situação imaginária ou improvável.', ["If I won the lottery, I'd buy a house."]],
    ['Conselho', 'If I were you…', ["If I were you, I'd call her."]]],
    cuidado: 'Com to be, o certo é "were" para todos: "If I were rich".' },
  'must-have-to-should': { e: '📜', r: [
    ['Must', 'Obrigação que vem de mim ou regra forte.', ['I must study more.', 'You must wear a seatbelt.']],
    ['Have to', 'Obrigação de fora.', ['I have to work tomorrow.']],
    ['Should', 'Conselho.', ['You should see a doctor.']],
    ['Negativas', "Mustn't = proibido; don't have to = não precisa.", ["You mustn't smoke here.", "You don't have to come."]]],
    cuidado: '"Mustn\'t" e "don\'t have to" são opostos: proibido × opcional.' },
  'gerund-infinitive': { e: '🔀', r: [
    ['-ing depois de', 'Enjoy, finish, avoid, mind, keep.', ['I enjoy reading.', 'Stop talking!']],
    ['To depois de', 'Want, need, decide, hope, plan.', ['I want to travel.', 'She decided to leave.']],
    ['-ing como sujeito', 'A ação vira "coisa".', ['Swimming is fun.']],
    ['Depois de preposição', 'Sempre -ing.', ["I'm good at cooking.", 'Thanks for coming.']]],
    cuidado: '"Stop smoking" (parar de fumar) × "stop to smoke" (parar para fumar).' },
  'relative-clauses': { e: '🔗', r: [
    ['Who', 'Pessoas.', ['The man who called you.']],
    ['Which', 'Coisas.', ['The book which I bought.']],
    ['That', 'Pessoas ou coisas (frase que define).', ['The car that I want.']],
    ['Sem pronome', 'Quando ele é o objeto, pode sumir.', ['The book I bought.']]],
    cuidado: 'Não repita o objeto: "The book that I bought", não "that I bought it".' },
  'passive-voice': { e: '🏗️', r: [
    ['Forma', 'To be + particípio.', ['The house was built in 1990.']],
    ['Quando usar', 'Importa a ação, não quem fez.', ['English is spoken here.']],
    ['By', 'Quem fez, se importar.', ['It was painted by Picasso.']],
    ['Tempos', 'Só o to be muda.', ['is made', 'was made', 'will be made', 'has been made']]],
    cuidado: 'O particípio é a 3ª coluna: "was written", não "was wrote".' },

  'present-perfect-continuous': { e: '🏃', r: [
    ['Forma', 'Have/has been + -ing.', ["I've been waiting for an hour."]],
    ['Duração até agora', 'Foco em quanto tempo.', ["She's been working here since May."]],
    ['Sinal visível', 'Explica um resultado de agora.', ["You're wet. Have you been running?"]]],
    cuidado: 'Com quantidade terminada use o perfect simples: "I\'ve read 3 books" (não "been reading 3").' },
  'past-perfect': { e: '⏮️', r: [
    ['Forma', 'Had + particípio.', ['I had eaten.']],
    ['Passado do passado', 'O que aconteceu antes de outra ação passada.', ['When I arrived, the film had started.']],
    ['Com before/after/by', '', ['By 10 pm, everyone had left.']]],
    cuidado: 'Se a ordem já está clara com before/after, o past simple também serve; o past perfect deixa a sequência explícita.' },
  'third-conditional': { e: '🕰️', r: [
    ['Forma', 'If + had + particípio, would have + particípio.', ['If I had studied, I would have passed.']],
    ['Uso', 'Passado que não aconteceu: arrependimento, imaginação.', ["If you had told me, I'd have helped."]],
    ['Na fala', "Would have → would've.", ["I would've gone."]]],
    cuidado: 'Não use would nos dois lados: "If I had known", nunca "If I would have known".' },
  'reported-speech': { e: '🗣️', r: [
    ['Tempo volta um passo', 'Present → past, will → would.', ['"I\'m tired" → She said she was tired.']],
    ['Say × tell', 'Tell precisa de quem ouviu.', ['He said that…', 'He told me that…']],
    ['Perguntas', 'If/whether, ordem de afirmação.', ['She asked if I was OK.', 'He asked where I lived.']],
    ['Ordens', 'Tell/ask + to.', ['She told me to wait.']]],
    cuidado: 'Pergunta relatada não tem do/did nem inversão: "He asked where I lived", não "where did I live".' },
  'deduction': { e: '🔎', r: [
    ['Must', 'Tenho certeza que sim.', ['He must be tired.']],
    ['Might / may / could', 'Talvez.', ['She might be at home.']],
    ["Can't", 'Tenho certeza que não.', ["That can't be true."]],
    ['No passado', '+ have + particípio.', ['She must have forgotten.', "He can't have seen it."]]],
    cuidado: 'O contrário de "must be" (certeza) é "can\'t be", não "mustn\'t be".' },
  'used-to': { e: '🧓', r: [
    ['Used to', 'Hábito do passado que acabou.', ['I used to smoke.']],
    ['Be used to + -ing', 'Estar acostumado.', ["I'm used to waking up early."]],
    ['Get used to + -ing', 'Ir se acostumando.', ["I'm getting used to the cold."]]],
    cuidado: 'Negativa e pergunta: "didn\'t use to", "Did you use to…?" (sem o d).' },
  'wish': { e: '🌠', r: [
    ['Presente', 'Wish + passado.', ['I wish I had more time.', 'I wish I were taller.']],
    ['Passado', 'Wish + had + particípio (arrependimento).', ['I wish I had studied more.']],
    ['Irritação', 'Wish + would.', ['I wish you would stop.']],
    ['If only', 'Mais forte, mesma estrutura.', ['If only I knew!']]],
    cuidado: 'Wish não vai com presente: "I wish I had", não "I wish I have".' },
  'phrasal-verbs': { e: '🧩', r: [
    ['O que são', 'Verbo + partícula com sentido novo.', ['give up = desistir', 'find out = descobrir']],
    ['Separáveis', 'O objeto pode ir no meio.', ['turn off the light', 'turn the light off']],
    ['Pronome', 'Com pronome, sempre no meio.', ['turn it off']],
    ['Inseparáveis', '', ['look after the kids', 'get over it']]],
    cuidado: 'Nunca "turn off it": pronome sempre entre o verbo e a partícula.' },

  'mixed-conditionals': { e: '🔀', r: [
    ['Passado → presente', 'If + had + particípio, would + verbo.', ['If I had taken the job, I would be rich now.']],
    ['Presente → passado', 'If + passado, would have + particípio.', ["If I were braver, I'd have spoken up."]],
    ['Como pensar', 'Cada metade usa o tempo do seu momento.', ['condição passada, resultado agora']]],
    cuidado: 'Confira o tempo de cada lado separadamente; "now" pede would + verbo.' },
  'inversion': { e: '🙃', r: [
    ['Negativos na frente', 'Auxiliar antes do sujeito.', ['Never have I seen such a mess.', 'Rarely does she complain.']],
    ['Not only', '', ['Not only did he lie, but he also…']],
    ['Condicional formal', 'Sem if.', ['Had I known, I would have come.', 'Should you need help, call me.']]],
    cuidado: 'Só com a expressão negativa no começo: "I have never seen" continua normal.' },
  'cleft-sentences': { e: '🔦', r: [
    ['It was… that', 'Destaca uma parte.', ['It was John that called.', 'It was in May that we met.']],
    ['What… is', 'Destaca a ação ou a coisa.', ['What I need is a break.']],
    ['All… is', 'Só isso.', ['All I want is some sleep.']]],
    cuidado: 'O verbo concorda com o "what" (singular): "What I need is two weeks off".' },
  'future-continuous-perfect': { e: '🚀', r: [
    ['Will be + -ing', 'Em andamento num momento futuro.', ["This time tomorrow I'll be flying."]],
    ['Will have + particípio', 'Terminado antes de um momento futuro.', ["By 2030 I'll have finished college."]],
    ['By', 'O prazo do perfect.', ['by Friday', 'by the time you arrive']]],
    cuidado: 'Depois de by the time vem presente: "by the time you arrive", não "will arrive".' },
  'advanced-passive': { e: '🏛️', r: [
    ['It is said that', 'Opinião geral.', ['It is said that he is rich.']],
    ['Sujeito + is said to', 'Versão pessoal.', ['He is said to be rich.', 'She is believed to have left.']],
    ['Have something done', 'Alguém faz para você.', ['I had my hair cut.']],
    ['Get', 'Passiva informal.', ['He got fired.']]],
    cuidado: 'Ação no passado: "is said to HAVE + particípio": "He is said to have lied".' },
  'participle-clauses': { e: '✂️', r: [
    ['-ing', 'Ações juntas ou causa, mesmo sujeito.', ['Feeling tired, I went to bed.']],
    ['Particípio', 'Sentido passivo.', ['Built in 1900, the house is old.']],
    ['Having + particípio', 'Uma ação antes da outra.', ['Having finished, she left.']]],
    cuidado: 'O sujeito tem que ser o mesmo: "Walking home, it started to rain" está errado (a chuva não andava).' },

  'subjunctive': { e: '🎩', r: [
    ['Depois de pedir/sugerir', 'Verbo puro, sem -s.', ['I suggest that he be on time.', 'They insisted that she leave.']],
    ['Expressões fixas', '', ['God save the King.', 'Be that as it may.']],
    ['Were', 'Situações irreais.', ['If I were you…', 'as if he were the boss']]],
    cuidado: 'Sem -s mesmo com he/she: "It is essential that she attend", não "attends".' },
  'ellipsis-substitution': { e: '🫥', r: [
    ['Ellipsis', 'Corta o que já se entende.', ["I can swim, but she can't.", 'Want some?']],
    ['So / not', 'Substitui uma frase.', ['I think so.', 'I hope not.']],
    ['One / ones', 'Substitui um substantivo.', ['the red one', 'the new ones']],
    ['Do so / too / either', '', ['So do I.', 'Neither do I.']]],
    cuidado: 'Concordar com negativa: "Neither do I" ou "Me neither", não "Me too".' },
  'hedging': { e: '🕊️', r: [
    ['Suavizar opinião', '', ['It seems that…', 'I tend to think…', 'Perhaps we could…']],
    ['Diminuir', '', ['a bit', 'slightly', 'somewhat']],
    ['Pedidos educados', '', ['Would you mind…?', 'I was wondering if…']],
    ['Discordar com jeito', '', ['I see your point, but…', "I'm not sure that's right."]]],
    cuidado: 'Em e-mail e reunião, "You are wrong" soa rude; prefira "I see it a bit differently".' },
  'emphasis-discourse': { e: '📣', r: [
    ['Do de ênfase', 'Do/does/did na afirmativa.', ['I do like it!', 'She did call.']],
    ['Contraste', '', ['However,', 'On the other hand,', 'Nevertheless,']],
    ['Somar e concluir', '', ['Moreover,', 'In addition,', 'All in all,']],
    ['Realçar', '', ['indeed', 'by far', 'the very best']]],
    cuidado: '"However" começa nova frase com vírgula depois; não junta duas frases como "but".' },
};
