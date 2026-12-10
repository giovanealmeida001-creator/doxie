// Gera o audiolivro com vozes neurais para todos os textos da biblioteca:
//   audio/<id>/s<N>.mp3  uma faixa por frase (mesma numeração do app.js), com a voz do narrador ou do personagem
//   audio/w/<palavra>.mp3 pronúncia de cada palavra
// Uso: node tools/gerar-audio.mjs   (só gera o que falta; apague um mp3 para refazê-lo)
import { mkdirSync, existsSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { loadLib, SENT, wordsOf } from './load-texts.mjs';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// Vozes de um idioma só: as "Multilingual" adivinham o idioma de cada pedido e erram em texto curto
// (teste com whisper: "come" saiu como grego, "Olha a Lia." como inglês). p = narração do Guia, mesma voz das aulas de gramática.
const VOICES = { p: 'pt-BR-AntonioNeural', f: 'en-US-AvaNeural', m: 'en-US-AndrewNeural', f2: 'en-US-EmmaNeural', m2: 'en-US-BrianNeural' };
const WORD_VOICE = 'f';

// Voz de cada frase, na ordem do app: fala com chave em dialogue → voz do personagem;
// frase que começa dentro de aspas abertas → continua a voz anterior; senão → narrador.
export function voicesOf(t) {
  const out = [];
  for (const p of t.text.split(/\n+/).filter(p => p.trim())) {
    let open = false, last = t.narrator || 'f';
    for (const s of (p.match(SENT) || []).filter(s => s.trim())) {
      const key = Object.keys(t.dialogue || {}).find(k => s.includes(k));
      const v = key ? t.dialogue[key] : open ? last : (t.narrator || 'f');
      out.push({ s: s.trim(), v });
      last = v;
      if ((s.match(/"/g) || []).length % 2) open = !open;
    }
  }
  return out;
}
{ const v = voicesOf({ narrator: 'f', dialogue: { 'Hi there': 'm' }, text: 'She came in. "Hi there. How are you?" He sat.' }).map(x => x.v).join();
  console.assert(v === 'f,m,m,f', 'voicesOf ' + v); }

const tts = {};
process.on('unhandledRejection', e => console.log('aviso: ' + e.message)); // falha de rede não derruba o lote
async function connect(v) {
  tts[v]?.close();
  tts[v] = new MsEdgeTTS();
  await tts[v].setMetadata(VOICES[v.split('#')[0]], /* 'f#2' = 2ª conexão da voz f */OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3); // menor que a voz oferece; depois rodar tools/comprimir-audio.mjs (32k)
}
export async function synth(text, file, v, rate, tries = 3) {
  if (existsSync(file)) return 0;
  try {
    if (!tts[v]) await connect(v);
    const { audioStream } = tts[v].toStream(text, { rate });
    const chunks = [];
    for await (const c of audioStream) chunks.push(c);
    if (!chunks.length) throw new Error('vazio');
    writeFileSync(file, Buffer.concat(chunks));
    return 1;
  } catch (e) {
    if (!tries) { console.log(`
falhou (rode de novo depois): ${file} (${e.message})`); return 0; }
    try { await connect(v); } catch { await new Promise(r => setTimeout(r, 5000)); } // conexão cai em lotes grandes
    return synth(text, file, v, rate, tries - 1);
  }
}

if (process.argv[1]?.endsWith('gerar-audio.mjs')) {
  const args = process.argv.slice(2);
  const onlyWords = args.includes('--palavras'); // só a pronúncia das palavras, para rodar em paralelo às frases
  const only = args.filter(a => !a.startsWith('--')).map(s => s.toUpperCase()); // ex.: node tools/gerar-audio.mjs A2
  const lib = loadLib('.', only.length ? only : undefined);
  const texts = Object.keys(lib).filter(l => !only.length || only.includes(l)).flatMap(l => lib[l]);
  mkdirSync('audio/w', { recursive: true });
  let made = 0;
  const words = new Set();
  // palavras novas (vocab) primeiro: são as mais clicadas
  for (const t of texts) for (const k of Object.keys(t.vocab || {})) words.add(k.toLowerCase());
  for (const t of texts) {
    mkdirSync(`audio/${t.id}`, { recursive: true });
    if (!onlyWords) {
      // audio/<id>/frases.json guarda o que cada sN.mp3 narra: frase reescrita (ou voz trocada) é gravada de novo,
      // senão o áudio velho fica e a narração sai adiantada em relação ao destaque
      const fr = voicesOf(t), man = `audio/${t.id}/frases.json`;
      const velho = existsSync(man) ? JSON.parse(readFileSync(man, 'utf8')) : null;
      if (velho) fr.forEach(({ s, v }, i) => { if (velho[i] !== v + '|' + s) rmSync(`audio/${t.id}/s${i}.mp3`, { force: true }); });
      for (const [i, { s, v }] of fr.entries()) made += await synth(s, `audio/${t.id}/s${i}.mp3`, v, 0.95);
      writeFileSync(man, JSON.stringify(fr.map(({ s, v }) => v + '|' + s)));
    }
    for (const w of wordsOf(t.text)) words.add(w);
    process.stdout.write(`\r${t.id}   `);
  }
  let n = 0;
  // 4 conexões em paralelo: palavras são curtas e o tempo é quase todo de ida e volta na rede
  const queue = [...words];
  await Promise.all([1, 2, 3, 4].map(async c => {
    for (let w; (w = queue.shift());) {
      made += await synth(w, `audio/w/${w}.mp3`, `${WORD_VOICE}#${c}`, 0.85);
      if (++n % 100 === 0) process.stdout.write(`\rpalavras ${n}/${words.size}   `);
    }
  }));
  Object.values(tts).forEach(x => x.close());
  console.log(`\n${texts.length} textos, ${words.size} palavras, ${made} arquivos novos`);
}
