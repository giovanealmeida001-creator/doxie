// Legenda adiantada para vídeos abertos dentro do app (arquivo do PC ou link do YouTube).
// O ffmpeg tira o áudio direto da fonte, bem mais rápido que o vídeo toca; cada frase vai para o whisper
// e volta com o horário exato no vídeo. A tela mostra a frase no segundo certo: sem atraso e sem reescrever ao voltar.
const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const TOOLS = process.env.LV_TOOLS || 'E:/tools';
// usa o primeiro que existir: pasta de ferramentas no E: ou cópias que já estão no PC (Stremio traz ffmpeg; agent-reach traz yt-dlp)
const first = (...l) => l.find(p => p && fs.existsSync(p)) || l[1];
const JUNTO = path.join(__dirname, '..', 'ferramentas'); // versão para outros PCs: ffmpeg e yt-dlp vêm junto do app
const FFMPEG = first(process.env.FFMPEG, path.join(JUNTO, 'ffmpeg.exe'), path.join(TOOLS, 'ffmpeg/bin/ffmpeg.exe'), path.join(process.env.LOCALAPPDATA || '', 'Programs/Stremio/ffmpeg.exe'));
const YTDLP = first(process.env.YTDLP, path.join(JUNTO, 'yt-dlp.exe'), path.join(TOOLS, 'yt-dlp/yt-dlp.exe'), 'E:/cloud/uv/tools/agent-reach/Scripts/yt-dlp.exe');
const WHISPER = 'http://127.0.0.1:8178', CTRL = 'http://127.0.0.1:8179';
const RATE = 16000, FRAME = 320; // quadros de 20 ms

// Mesma limpeza da legenda ao vivo: tira [Music], (risos), ♪ e as frases que o whisper inventa no silêncio
// Palavra com letra de outra escrita (看, ść, β…) é o whisper inventando no barulho: sai da legenda
const ESTRANHA = /[^\x00-\x7F\u00C0-\u00FF\u2018\u2019\u201C\u201D\u2013\u2014\u2026]/;
const clean = t => t.replace(/\[[^\]]*\]|\([^)]*\)|♪+/g, ' ').split(/\s+/).filter(w => !ESTRANHA.test(w)).join(' ').trim();
const junk = t => !t || /^(thank you|thanks for watching|you|bye)\.?!?$/i.test(t) || /subscribe|like and share/i.test(t) || !/[a-z]/i.test(t);

function wav(pcm) { // Int16 mono 16 kHz → WAV
  const h = Buffer.alloc(44), n = pcm.length * 2;
  h.write('RIFF', 0); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40);
  return Buffer.concat([h, Buffer.from(pcm.buffer, pcm.byteOffset, n)]);
}
const rms = (a, o, n) => { let s = 0; for (let i = o; i < o + n; i++) s += a[i] * a[i]; return Math.sqrt(s / n) / 32768; };

// Corta o áudio em frases: fecha na primeira pausa depois de 1 s, no máximo 4,5 s (o whisper olha 5,1 s: -ac 256)
function* phrases(pcm, t0) {
  let start = 0, quiet = 0, voiced = -1, lastVoice = 0;
  for (let o = 0; o + FRAME <= pcm.length; o += FRAME) {
    const loud = rms(pcm, o, FRAME) > 0.012;
    if (loud) { quiet = 0; if (voiced < 0) voiced = o; lastVoice = o + FRAME; } else quiet += FRAME;
    const len = o + FRAME - start;
    if ((len > RATE && quiet > RATE * 0.25) || len > RATE * 4.5) {
      if (voiced >= 0) yield { pcm: pcm.subarray(start, o + FRAME), s: t0 + voiced / RATE, e: t0 + lastVoice / RATE };
      start = o + FRAME; quiet = 0; voiced = -1;
    }
  }
  return start; // o que sobrou espera mais áudio
}

const cacheDir = app => { const d = path.join(app.getPath('userData'), 'legendas-videos'); fs.mkdirSync(d, { recursive: true }); return d; };

class Job {
  constructor(app, send) { this.app = app; this.send = send; this.src = null; this.proc = null; this.segs = []; this.done = []; }

  // src: { file } ou { url }; volta o que já tinha sido transcrito antes (abre na hora da 2ª vez)
  async open(src) {
    this.stop();
    this.src = src; this.ended = null; this.dur = src.dur || 0;
    const id = src.file ? `${src.file}|${fs.statSync(src.file).size}` : src.url;
    const key = id + '|a' + (src.audio || 0) + '|v2'; // cada faixa de áudio tem a sua legenda; v2: transcritor mais preciso, refaz as antigas
    this.cache = path.join(cacheDir(this.app), crypto.createHash('sha1').update(key).digest('hex').slice(0, 16) + '.json');
    try { ({ segs: this.segs, done: this.done } = JSON.parse(fs.readFileSync(this.cache, 'utf8'))); } catch { this.segs = []; this.done = []; }
    if (src.url && !src.direct) this.input = await this.audioUrl(src.url);
    else if (src.url) this.input = src.url; // link direto de vídeo (Stremio, servidor de casa…): o ffmpeg lê dali mesmo
    else this.input = src.file;
    await fetch(CTRL + '/on', { method: 'POST' }).catch(() => {});
    this.seek(0);
    return { segs: this.segs };
  }

  // YouTube: o yt-dlp só descobre o endereço do áudio; o ffmpeg lê direto de lá (e consegue pular para qualquer ponto)
  audioUrl(url) {
    return new Promise((ok, fail) => execFile(YTDLP, ['-f', 'bestaudio', '-g', '--no-playlist', url], { timeout: 60000, windowsHide: true },
      (err, out) => err ? fail(new Error('Não consegui abrir esse link. Confira se é um vídeo do YouTube.')) : ok(out.trim().split('\n')[0])));
  }

  // Trecho já pronto em volta de t? Então continua de onde ele termina; senão começa em t
  seek(t) {
    const r = this.done.find(([a, b]) => t >= a - 0.5 && t < b);
    const from = r ? r[1] : Math.max(0, t - 1);
    if (this.proc && this.range && from >= this.range[0] && from <= this.range[1] + 2) return; // já está transcrevendo ali
    this.run(from);
  }

  run(from) {
    this.stop();
    if (this.ended != null && from >= this.ended - 0.5) return;
    const range = this.range = [from, from];
    this.done.push(range);
    const p = this.proc = spawn(FFMPEG, ['-nostdin', '-loglevel', 'error', '-ss', String(from), '-i', this.input, '-map', `0:a:${this.src.audio || 0}?`, '-vn', '-ac', '1', '-ar', String(RATE), '-f', 's16le', 'pipe:1'], { windowsHide: true });
    let buf = new Int16Array(0), t0 = from, busy = false, closed = false, prev = null;
    const work = async () => {
      if (busy || this.proc !== p) return;
      busy = true;
      const it = phrases(buf, t0); let r;
      while (!(r = it.next()).done) {
        if (this.proc !== p) return;
        const ph = r.value;
        // pulou para um trecho já transcrito: emenda e continua depois dele
        const next = this.done.find(x => x !== range && ph.s >= x[0] && ph.s < x[1]);
        if (next) { range[1] = Math.max(range[1], ph.s); this.merge(); return this.run(next[1]); }
        // a frase anterior vai junto como contexto (só se foi logo antes): a mesma palavra sai igual nas repetições
        const text = await this.transcribe(ph.pcm, prev && ph.s - prev.e < 6 ? prev.text : '');
        if (this.proc !== p) return;
        if (!junk(text)) { const seg = prev = { s: +ph.s.toFixed(2), e: +ph.e.toFixed(2), text }; this.segs.push(seg); this.send('seg', seg); if (this.segs.length % 15 === 0) this.save(); }
        range[1] = ph.e; this.progress();
      }
      const used = r.value; t0 += used / RATE; buf = buf.slice(used); range[1] = Math.max(range[1], t0); this.progress();
      busy = false;
      if (closed) return this.finish(p, range, t0);
      p.stdout.resume(); // pede mais áudio só quando o whisper deu conta (não enche a memória num filme de 2 h)
    };
    p.stdout.on('data', d => {
      const add = new Int16Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length - (d.length % 2)));
      const all = new Int16Array(buf.length + add.length); all.set(buf); all.set(add, buf.length); buf = all;
      if (buf.length > RATE * 8) { p.stdout.pause(); work(); }
    });
    p.stdout.on('end', () => { closed = true; work(); });
    p.on('error', () => this.send('erro', 'Falta o ffmpeg em ' + FFMPEG));
  }

  finish(p, range, t) {
    if (this.proc !== p) return;
    range[1] = Math.max(range[1], t); this.ended = t; this.proc = null; this.merge();
    this.progress(true); this.send('pronto', null);
  }

  // quanto do vídeo já tem legenda (avisa a tela no máximo a cada 1 s)
  progress(force) {
    if (!force && Date.now() - (this.lastProg || 0) < 1000) return;
    this.lastProg = Date.now();
    const pronto = this.done.reduce((n, [a, b]) => n + Math.max(0, b - a), 0);
    this.send('progresso', { pronto, dur: this.dur, ate: this.range?.[1] || 0 });
  }

  async transcribe(pcm, prompt) {
    const fd = new FormData();
    fd.append('file', new Blob([wav(pcm)], { type: 'audio/wav' }), 'f.wav'); fd.append('response_format', 'json'); fd.append('temperature', '0');
    if (prompt) fd.append('prompt', prompt.slice(-200));
    for (let i = 0; i < 40; i++) { // o whisper pode estar ligando ainda
      try { const r = await fetch(WHISPER + '/inference', { method: 'POST', body: fd }); return clean((await r.json()).text || ''); }
      catch { await new Promise(r => setTimeout(r, 500)); }
    }
    return '';
  }

  merge() {
    this.done.sort((a, b) => a[0] - b[0]);
    const m = [];
    for (const r of this.done) { const l = m[m.length - 1]; if (l && r[0] <= l[1] + 1) l[1] = Math.max(l[1], r[1]); else m.push([...r]); }
    this.done = m; if (this.range) this.range = m.find(r => r[0] <= this.range[0] && r[1] >= this.range[1]) || this.range;
    this.segs.sort((a, b) => a.s - b.s);
    this.save();
  }
  save() { fs.writeFile(this.cache, JSON.stringify({ segs: this.segs, done: this.done }), () => {}); }

  stop() { if (this.proc) { const p = this.proc; this.proc = null; p.kill(); this.merge(); } }
}

const FFPROBE = FFMPEG.replace(/ffmpeg(.exe)?$/i, 'ffprobe$1');
module.exports = { Job, phrases, wav, FFMPEG, FFPROBE };
