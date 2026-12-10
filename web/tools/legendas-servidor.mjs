// Controle do transcritor das Legendas ao vivo (versão PC). Fica leve em segundo plano e só liga o whisper
// (que ocupa ~600 MB de memória) quando o botão Liga/Desliga do app pede.
// Uso: node tools/legendas-servidor.mjs   (o Legendas.bat faz isso)
import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { synth } from './gerar-audio.mjs';

const AUDIO_W = new URL('../audio/w/', import.meta.url); // mesma pasta das pronúncias geradas para a Biblioteca

// Versão para outros PCs: whisper e modelo vêm junto, na pasta ferramentas/ do app
const JUNTO = fileURLToPath(new URL('../ferramentas/', import.meta.url));
// Com a versão para placa de vídeo (NVIDIA) instalada, usa ela: a frase sai em uma fração do tempo
const GPU_BIN = 'E:/tools/whisper-cuda/Release/whisper-server.exe';
const BIN = process.env.WHISPER_BIN || (existsSync(GPU_BIN) ? GPU_BIN : existsSync(JUNTO + 'whisper/whisper-server.exe') ? JUNTO + 'whisper/whisper-server.exe' : 'E:/tools/whisper/bin/Release/whisper-server.exe');
const MODEL = process.env.WHISPER_MODEL || (existsSync(JUNTO + 'ggml-small.bin') ? JUNTO + 'ggml-small.bin' : 'E:/tools/whisper/ggml-small.bin');
const PORT = 8179, WHISPER_PORT = 8178;
let child = null;

const alive = async () => { try { await fetch(`http://127.0.0.1:${WHISPER_PORT}/`, { signal: AbortSignal.timeout(800) }); return true; } catch { return false; } };

async function turnOn() {
  if (await alive()) return true;
  if (!child) {
    // Placa de vídeo: ouve o trecho inteiro e compara 5 leituras (testado com ruído de filme: 0 erro contra 3, e ~0,3 s por frase).
    // Sem placa: modo leve (só metade do áudio, 1 leitura), senão não acompanha o filme.
    const modo = BIN === GPU_BIN ? ['-bs', '5', '-bo', '5'] : ['-ac', '256', '-nf', '-bo', '1'];
    child = spawn(BIN, ['-m', MODEL, '--host', '127.0.0.1', '--port', String(WHISPER_PORT), '-t', '6', '-l', 'en', ...modo], { stdio: 'ignore', windowsHide: true });
    child.on('exit', () => { child = null; });
    child.on('error', e => { console.log('não consegui abrir o whisper: ' + e.message); child = null; });
  }
  for (let i = 0; i < 60 && child; i++) { if (await alive()) return true; await new Promise(r => setTimeout(r, 500)); }
  return false;
}
function turnOff() { child?.kill(); child = null; }

http.createServer(async (req, res) => {
  // só o app local chama aqui; CORS aberto porque o app roda em outra porta
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  const send = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (req.method === 'OPTIONS') return res.end();
  // Palavra sem pronúncia gravada (veio da legenda ou de um PDF): grava agora com a voz neural e guarda para a próxima vez
  if (req.url.startsWith('/palavra?') && req.method === 'POST') {
    const w = new URL(req.url, 'http://x').searchParams.get('w')?.toLowerCase() || '';
    if (!/^[a-z][a-z'-]{0,39}$/.test(w)) return send({ ok: false }); // só palavra simples: nada de caminho de arquivo
    const file = new URL(w + '.mp3', AUDIO_W);
    if (!existsSync(file)) await synth(w, file, 'f#9', 0.85).catch(() => 0);
    return send({ ok: existsSync(file) });
  }
  if (req.url === '/status') return send({ on: await alive() });
  if (req.url === '/on' && req.method === 'POST') return send({ on: await turnOn() });
  if (req.url === '/off' && req.method === 'POST') { turnOff(); return send({ on: false }); }
  res.statusCode = 404; res.end();
}).on('error', e => console.log(e.code === 'EADDRINUSE' ? 'O controle já está aberto em outra janela; usando aquele.' : 'erro: ' + e.message))
  .listen(PORT, '127.0.0.1', () => console.log(`Transcritor pronto para ligar (porta ${PORT}). Deixe esta janela aberta.`));

for (const s of ['SIGINT', 'SIGTERM', 'exit']) process.on(s, () => { turnOff(); if (s !== 'exit') process.exit(0); });
