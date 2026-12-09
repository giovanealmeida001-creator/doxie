// Versão de PC do Doxie (Electron): janela do app + legenda transparente por cima de tudo.
// Serve o próprio app num servidor local (mesma origem nas duas janelas = mesmo vocabulário) e liga o transcritor.
const { app, BrowserWindow, ipcMain, session, desktopCapturer, screen, dialog, Notification, powerSaveBlocker } = require('electron');
const { Job, FFMPEG, FFPROBE } = require('./video.cjs');
const { spawn, execFile } = require('node:child_process');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');

const ROOT = path.join(__dirname, '..');
app.setPath('userData', path.join(ROOT, '.dados-pc')); // dados da versão de PC no disco E, junto do app
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.mov': 'video/mp4',
  '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// Servidor estático com Range (o player de áudio pede pedaços do mp3)
function serve() {
  return new Promise(ok => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (rel.startsWith('/__t/')) return transcode(req, res, rel.slice(5));
      const vid = rel.startsWith('/__v/') && VIDEOS.get(rel.slice(5)); // vídeo que a pessoa escolheu no PC (só esses, fora da pasta do app)
      const file = vid || path.join(ROOT, rel === '/' ? 'index.html' : rel);
      if (!vid && !file.startsWith(ROOT)) { res.statusCode = 403; return res.end(); } // nada fora da pasta do app
      fs.stat(file, (err, s) => {
        if (err || !s.isFile()) { res.statusCode = 404; return res.end(); }
        res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
        res.setHeader('Accept-Ranges', 'bytes');
        const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
        if (m) {
          const a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : s.size - 1;
          res.statusCode = 206; res.setHeader('Content-Range', `bytes ${a}-${b}/${s.size}`); res.setHeader('Content-Length', b - a + 1);
          return fs.createReadStream(file, { start: a, end: b }).pipe(res);
        }
        res.setHeader('Content-Length', s.size);
        fs.createReadStream(file).pipe(res);
      });
    });
    srv.listen(+process.env.LV_PORT || 5174, '127.0.0.1', () => ok(`http://127.0.0.1:${srv.address().port}`));
    srv.on('error', () => srv.listen(0, '127.0.0.1', () => ok(`http://127.0.0.1:${srv.address().port}`))); // porta ocupada: qualquer livre
  });
}

let win, overlay, drag = null, job = null;
const TRANS = new Map(); // token → como converter (vídeo copiado ou recodificado)

// Filme em formato que o player não toca (som AC3/DTS, mkv estranho…): o ffmpeg converte na hora, a partir do segundo s.
// A imagem passa direto (h264/hevc/vp9/av1); só o som vira AAC estéreo, então quase não pesa.
function transcode(req, res, token) {
  const src = VIDEOS.get(token), how = TRANS.get(token);
  if (!src || !how) { res.statusCode = 404; return res.end(); }
  const s = Math.max(0, Number(new URL(req.url, 'http://x').searchParams.get('s')) || 0);
  const v = how.copy ? ['-c:v', 'copy', ...(how.hevc ? ['-tag:v', 'hvc1'] : [])] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22'];
  // imagem copiada só começa em quadro-chave; -noaccurate_seek faz o som começar ali também (senão ele sai adiantado).
  // s vem do video:keyframe; +0,25 s porque o ffmpeg recua para o quadro-chave anterior se o pedido cair em cima dele
  const ss = how.copy && s > 0 ? ['-noaccurate_seek', '-ss', String(s + 0.25)] : ['-ss', String(s)];
  const p = spawn(FFMPEG, ['-nostdin', '-loglevel', 'error', ...ss, '-i', src, '-map', '0:v:0?', '-map', `0:a:${how.audio || 0}?`, '-sn', ...v,
    '-c:a', 'aac', '-ac', '2', '-b:a', '160k', '-f', 'mp4', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', 'pipe:1'], { windowsHide: true });
  res.writeHead(200, { 'Content-Type': 'video/mp4', 'Cache-Control': 'no-store' });
  p.stdout.pipe(res);
  p.on('error', () => res.end());
  res.on('close', () => p.kill());
}
const probe = input => new Promise((ok, fail) => execFile(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name:stream_tags=language,title:format=format_name,duration', '-of', 'json', input],
  { timeout: 30000, windowsHide: true }, (err, out) => err ? fail(err) : ok(JSON.parse(out))));
// Com a imagem copiada (-c:v copy) o ffmpeg só consegue começar a imagem num quadro-chave, mas o som começa no segundo exato:
// pedir o pulo exatamente no quadro-chave anterior faz os dois começarem juntos.
ipcMain.handle('video:keyframe', async (_e, token, t) => {
  const src = VIDEOS.get(token), how = TRANS.get(token);
  if (!src || !how?.copy || t <= 0) return t;
  const out = await new Promise(ok => execFile(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-skip_frame', 'nokey', '-read_intervals', `${Math.max(0, t - 20)}%${t + 0.05}`,
    '-show_entries', 'frame=pts_time,best_effort_timestamp_time:format=start_time', '-of', 'json', src], { timeout: 10000, windowsHide: true },
    (err, o) => { try { ok(err ? null : JSON.parse(o)); } catch { ok(null); } }));
  const t0 = +out?.format?.start_time || 0; // os tempos do ffprobe contam desde o início do arquivo; o -ss conta desde o início do filme
  const ks = (out?.frames || []).map(f => +(f.pts_time ?? f.best_effort_timestamp_time) - t0).filter(k => k <= t + 0.01);
  return ks.length ? Math.max(0, Math.max(...ks)) : t; // sem quadro-chave por perto: pulo antigo
});
const VIDEOS = new Map();
const POS_FILE = path.join(app.getPath('userData'), 'legenda-posicao.json');
function makeOverlay(base) {
  const { workArea } = screen.getPrimaryDisplay();
  const h = 230;
  let pos = { x: workArea.x, y: workArea.y + workArea.height - h - 40 };
  try { // última posição onde a pessoa arrastou a legenda, se ainda cabe em alguma tela
    const p = JSON.parse(fs.readFileSync(POS_FILE, 'utf8'));
    const wa = screen.getDisplayMatching({ x: p.x, y: p.y, width: workArea.width, height: h }).workArea;
    if (p.y >= wa.y - h / 2 && p.y <= wa.y + wa.height - h / 2) pos = p;
  } catch {}
  overlay = new BrowserWindow({
    x: pos.x, y: pos.y, width: workArea.width, height: h,
    transparent: true, frame: false, resizable: false, skipTaskbar: true, focusable: false, hasShadow: false, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver'); // por cima até de vídeo em tela cheia
  overlay.setIgnoreMouseEvents(true, { forward: true }); // cliques passam para o vídeo, menos em cima das palavras
  overlay.loadURL(base + '/overlay.html');
  overlay.on('closed', () => { overlay = null; });
}

// ---------- Lembrete diário ----------
// Uma tarefa agendada do Windows abre o app com --lembrete no horário escolhido. Se a pessoa ainda não estudou hoje,
// aparece uma notificação; clicar nela abre o app. Estudou hoje ou lembrete desligado: fecha sem mostrar nada.
// shortcut: PC desligado na hora = sem lembrete naquele dia; para "rodar quando ligar", criar a tarefa por XML (StartWhenAvailable).
const TESTE = !!process.env.LV_PORT; // os testes automáticos nunca mexem na tarefa do Windows da pessoa
const LEMB_FILE = path.join(app.getPath('userData'), TESTE ? 'lembrete-teste.json' : 'lembrete.json');
const TAREFA = 'Doxie lembrete';
const lerLemb = () => { try { return JSON.parse(fs.readFileSync(LEMB_FILE, 'utf8')); } catch { return {}; } };
const hojeUTC = () => new Date().toISOString().slice(0, 10); // mesmo dia() do app
function tarefa(l) {
  const args = l.on ? ['/Create', '/F', '/SC', 'DAILY', '/ST', l.hora, '/TN', TAREFA, '/TR', `"${process.execPath}" "${__dirname}" --lembrete`] : ['/Delete', '/F', '/TN', TAREFA];
  if (TESTE) return Promise.resolve('teste: schtasks ' + args.join(' '));
  return new Promise(ok => execFile('schtasks', args, { windowsHide: true }, (e, out, err) => ok(e && l.on ? 'erro: ' + (err || e.message) : 'ok')));
}
// Tela acesa enquanto o app toca áudio (o Windows apagaria a tela no meio da aula)
let bloqueio = null;
ipcMain.on('acordado', (_e, on) => {
  if (TESTE) console.log('tela acesa: ' + on);
  if (on && bloqueio === null) bloqueio = powerSaveBlocker.start('prevent-display-sleep');
  else if (!on && bloqueio !== null) { powerSaveBlocker.stop(bloqueio); bloqueio = null; }
});
ipcMain.handle('lembrete', async (_e, l) => {
  const ant = lerLemb(), novo = { ...ant, ...l };
  if (novo.hora && !/^\d\d:\d\d$/.test(novo.hora)) return 'hora inválida';
  fs.writeFileSync(LEMB_FILE, JSON.stringify(novo));
  return ant.on === novo.on && ant.hora === novo.hora ? 'igual' : tarefa(novo); // só refaz a tarefa quando liga, desliga ou muda a hora
});
function lembrete() {
  const l = lerLemb();
  const falta = l.dia === hojeUTC() ? l.pendente || [] : []; // matérias de hoje que ficaram para depois
  if (!l.on || (l.estudou === hojeUTC() && !falta.length) || !Notification.isSupported()) return Promise.resolve(false);
  const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const n = falta.length && l.estudou === hojeUTC() ? new Notification({ silent: true, title: 'Ainda falta terminar o estudo de hoje', icon: path.join(ROOT, 'icon.png'),
    body: `Faltam: ${falta.join(', ')}. Termine antes de amanhã, quando eu escolho as próximas matérias.` })
    : new Notification({ silent: true, title: 'O Doxie separou o seu estudo de hoje', icon: path.join(ROOT, 'icon.png'),
    body: (l.dias > 1 && l.estudou === ontem ? `Não perca a sua sequência de ${l.dias} dias! ` : '') + `Revisão, aula, texto e conversa já estão escolhidos. São ${l.min || 40} min.` });
  // o Doxie late junto com o aviso: janela invisível toca o latido (a notificação do Windows não aceita som próprio)
  const late = new BrowserWindow({ show: false, webPreferences: { autoplayPolicy: 'no-user-gesture-required' } });
  if (TESTE) late.webContents.on('media-started-playing', () => console.log('LATIDO TOCOU'));
  late.loadFile(path.join(__dirname, 'latido.html')).catch(() => {});
  setTimeout(() => late.isDestroyed() || late.destroy(), 6000);
  return new Promise(ok => { n.on('click', () => ok(true)); n.show(); setTimeout(() => ok(false), 30 * 60e3); });
}
if (process.platform === 'win32') app.setAppUserModelId('Doxie');

app.whenReady().then(async () => {
  if (process.argv.includes('--lembrete') && !(await lembrete())) return app.quit();
  const base = await serve();
  import('../tools/legendas-servidor.mjs').catch(e => console.log('controle do transcritor: ' + e.message)); // liga/desliga o whisper
  // Legendas no PC: captura o som do sistema inteiro (qualquer player, filme, navegador), sem janela de escolha
  session.defaultSession.setDisplayMediaRequestHandler(async (req, cb) => {
    const [src] = await desktopCapturer.getSources({ types: ['screen'] });
    cb({ video: src, audio: 'loopback' });
  });
  win = new BrowserWindow({ width: 1200, height: 850, title: 'Doxie', icon: path.join(__dirname, 'doxie.ico'), backgroundColor: '#0A0F1E', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') } });
  win.loadURL(base);
  // avisos e erros da página vão para .dados-pc/console.log, para diagnosticar problemas que só aparecem no PC da pessoa
  win.webContents.on('console-message', (e, level, msg) => {
    const lv = e.level ?? level, txt = e.message ?? msg;
    if (lv === 'warning' || lv === 'error' || lv >= 2) fs.appendFile(path.join(app.getPath('userData'), 'console.log'), `${new Date().toISOString()} ${txt}\n`, () => {});
  });
  win.on('closed', () => { overlay?.close(); app.quit(); });
  makeOverlay(base);
  // LV_TEST=caminho.png: manda frases de teste para a legenda e salva uma foto dela (verificação automática)
  // LV_VIDEO=arquivo + LV_TEST=foto.png: abre o vídeo no player do app, pula para 12,5 s e fotografa a janela
  // LV_JS: roda um trecho na janela, espera LV_WAIT ms, fotografa em LV_TEST e mostra LV_OUT (testes automáticos)
  if (process.env.LV_JS) win.webContents.once('did-finish-load', async () => {
    if (process.env.LV_VIDEO) VIDEOS.set('teste.mp4', process.env.LV_VIDEO);
    await win.webContents.executeJavaScript(process.env.LV_JS + '; 0');
    await new Promise(r => setTimeout(r, Number(process.env.LV_WAIT || 3000)));
    // LV_CLICK=#id: clique de mouse de verdade no centro do elemento (testa se tem algo por cima bloqueando)
    for (const sel of (process.env.LV_CLICK || '').split(',').filter(Boolean)) {
      const r = await win.webContents.executeJavaScript(`(() => { const b = document.querySelector('${sel}').getBoundingClientRect(); return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }; })()`);
      win.focus(); win.webContents.sendInputEvent({ type: 'mouseMove', x: r.x, y: r.y });
      for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await new Promise(r => setTimeout(r, 800));
    }
    if (process.env.LV_TEST) fs.writeFileSync(process.env.LV_TEST, (await win.webContents.capturePage()).toPNG());
    console.log(await win.webContents.executeJavaScript(process.env.LV_OUT || '""'));
    app.quit();
  });
  else   if (process.env.LV_YT) win.webContents.once('did-finish-load', async () => {
    await win.webContents.executeJavaScript(`show('vSubs'); $('vdLink').value = ${JSON.stringify(process.env.LV_YT)}; $('vdLinkF').requestSubmit(); 0`);
    await new Promise(r => setTimeout(r, 16000));
    await win.webContents.executeJavaScript('VD.yt.mute(); VD.yt.seekTo(5, true); VD.yt.playVideo(); 0');
    await new Promise(r => setTimeout(r, 2500));
    fs.writeFileSync(process.env.LV_TEST, (await win.webContents.capturePage()).toPNG());
    console.log(await win.webContents.executeJavaScript('JSON.stringify({ t: vdTime().toFixed(1), sub: $("vdSub").textContent, linhas: VD.segs.length, status: $("vdStatus").textContent })'));
    app.quit();
  });
  else   if (process.env.LV_VIDEO) win.webContents.once('did-finish-load', async () => {
    const token = 'teste' + path.extname(process.env.LV_VIDEO); VIDEOS.set(token, process.env.LV_VIDEO);
    await win.webContents.executeJavaScript(`show('vSubs'); VD.kind = 'file'; $('vdVideo').src = '/__v/${token}'; $('vdVideo').muted = true;
      vdOpen({ file: ${JSON.stringify(process.env.LV_VIDEO)} }, 'teste.mp4').then(() => { $('vdVideo').currentTime = 11.8; $('vdVideo').play(); })`);
    await new Promise(r => setTimeout(r, Number(process.env.LV_WAIT || 1200)));
    fs.writeFileSync(process.env.LV_TEST, (await win.webContents.capturePage()).toPNG());
    console.log(await win.webContents.executeJavaScript('JSON.stringify({ t: $("vdVideo").currentTime.toFixed(1), sub: $("vdSub").textContent, linhas: VD.segs.length, status: $("vdStatus").textContent })'));
    app.quit();
  });
  else if (process.env.LV_TEST) win.webContents.once('did-finish-load', async () => {
    overlay.showInactive();
    await new Promise(r => setTimeout(r, 2500));
    await win.webContents.executeJavaScript(`LG.ch.postMessage({ type: 'line', text: 'Did you see Tom last night? I went to the park.', src: 'teste' })`);
    await new Promise(r => setTimeout(r, 800));
    if (process.env.LV_TEST_PT) await overlay.webContents.executeJavaScript(`document.getElementById('ptBtn').click(); window.desktop.drag(true); setTimeout(() => window.desktop.drag(false), 300)`);
    await new Promise(r => setTimeout(r, 3000));
    const shot = await overlay.webContents.capturePage();
    fs.writeFileSync(process.env.LV_TEST, shot.toPNG());
    console.log('foto salva; atraso de teste ok');
    if (!process.env.LV_KEEP) app.quit();
  });
});

ipcMain.on('overlay', (_e, on) => { if (!overlay) return; overlay.setIgnoreMouseEvents(true, { forward: true }); on ? overlay.showInactive() : overlay.hide(); });
// Arrastar a legenda pela alça: segue o cursor enquanto o botão do mouse estiver apertado
ipcMain.on('drag', (_e, on) => {
  if (!overlay) return;
  clearInterval(drag?.timer);
  if (!on) {
    drag = null;
    const [x, y] = overlay.getPosition();
    fs.writeFile(POS_FILE, JSON.stringify({ x, y }), () => {});
    return;
  }
  const c0 = screen.getCursorScreenPoint(), [x0, y0] = overlay.getPosition();
  drag = { timer: setInterval(() => {
    const c = screen.getCursorScreenPoint();
    overlay?.setPosition(x0 + c.x - c0.x, y0 + c.y - c0.y);
  }, 16) };
});
// Assistir no app: escolher arquivo, abrir (arquivo ou link), avisar onde o vídeo está
ipcMain.handle('video:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Escolha um vídeo', properties: ['openFile'],
    filters: [{ name: 'Vídeos', extensions: ['mp4', 'mkv', 'webm', 'm4v', 'mov', 'avi'] }] });
  if (r.canceled) return null;
  const file = r.filePaths[0], token = Date.now().toString(36) + path.extname(file).toLowerCase();
  VIDEOS.set(token, file);
  return { file, name: path.basename(file), url: '/__v/' + encodeURIComponent(token) };
});
// Antes de tocar: lê o formato; se o player embutido toca, vai direto; senão, usa a conversão na hora
ipcMain.handle('video:prepare', async (_e, src) => {
  const input = src.file || src.url;
  let token = [...VIDEOS].find(([, v]) => v === input)?.[0];
  if (!token) { token = Date.now().toString(36) + (src.file ? path.extname(src.file).toLowerCase() : ''); VIDEOS.set(token, input); }
  let info;
  try { info = await probe(input); } catch { return { erro: 'Não consegui ler esse vídeo. Confira se o arquivo abre ou se o link ainda vale (links do Stremio expiram).' }; }
  // Filme com vários áudios (dublado + original): usa a faixa em inglês para ouvir e para legendar
  const auds = info.streams.filter(x => x.codec_type === 'audio');
  let ai = auds.findIndex(x => /^(en|eng|english)$/i.test(x.tags?.language || '') || /english|ingl[eê]s/i.test(x.tags?.title || ''));
  if (ai < 0) ai = 0;
  const v = info.streams.find(x => x.codec_type === 'video'), a = auds[ai];
  const dur = +info.format.duration || 0;
  const okV = !v || ['h264', 'vp8', 'vp9', 'av1'].includes(v.codec_name), okA = !a || ['aac', 'mp3', 'opus', 'vorbis', 'flac'].includes(a.codec_name);
  const okC = /mp4|mov|webm|matroska/.test(info.format.format_name || '');
  if (okV && okA && okC && ai === 0) return { mode: 'native', audio: 0, url: src.file ? '/__v/' + encodeURIComponent(token) : src.url, dur };
  TRANS.set(token, { copy: !v || ['h264', 'hevc', 'vp9', 'av1'].includes(v.codec_name), hevc: v?.codec_name === 'hevc', audio: ai });
  return { mode: 'trans', audio: ai, url: '/__t/' + encodeURIComponent(token), dur, info: `${v?.codec_name || '-'} + ${a?.codec_name || '-'}` };
});
ipcMain.handle('video:open', async (_e, src) => {
  job ??= new Job(app, (type, data) => win?.webContents.send('video', type, data));
  try { return await job.open(src); } catch (e) { return { erro: e.message }; }
});
// Stremio: o servidor dele (porta 11470) lista os torrents que está tocando; pega o maior arquivo de vídeo do mais ativo
ipcMain.handle('video:stremio', async () => {
  let stats;
  try { stats = await (await fetch('http://127.0.0.1:11470/stats.json', { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return { erro: 'O Stremio não está aberto (ou o servidor dele não respondeu). Abra o Stremio, dê play no filme e tente de novo.' }; }
  const eng = Object.values(stats).filter(e => e?.files?.length).sort((a, b) => b.downloadSpeed - a.downloadSpeed)[0];
  if (!eng) return { direto: true }; // filme por link direto: não passa pelo servidor do Stremio
  const vids = eng.files.map((f, i) => ({ ...f, i })).filter(f => /\.(mp4|mkv|webm|m4v|mov|avi)$/i.test(f.name));
  const f = (vids.length ? vids : eng.files.map((x, i) => ({ ...x, i }))).sort((a, b) => b.length - a.length)[0];
  return { url: `http://127.0.0.1:11470/${eng.infoHash}/${f.i}`, name: f.name };
});
ipcMain.on('video:seek', (_e, t) => job?.seek(t));
ipcMain.on('video:stop', () => job?.stop());
ipcMain.on('clickable', (_e, on) => overlay?.setIgnoreMouseEvents(!on, { forward: true }));
app.on('window-all-closed', () => app.quit());

// Voz natural (a mesma dos textos) para as falas da IA: o app manda a frase, volta o MP3
// shortcut: precisa de internet (voz neural da Microsoft); sem ela o app cai na voz do sistema
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
// 3 conexões: cada uma gera uma frase por vez (duas ao mesmo tempo na mesma conexão embaralham o áudio),
// e as frases de uma resposta saem em paralelo, sem a 2ª esperar a 1ª terminar
const VOZES = [0, 1, 2].map(() => ({ tts: null, fila: Promise.resolve(), n: 0 }));
// quem = 'doxie': o mascote fala com voz masculina; o resto (palavras, legendas, PDF) com a voz dos textos
const VOZ = { doxie: 'en-US-AndrewNeural' };
ipcMain.handle('voz:falar', (_e, texto, quem) => {
  const c = VOZES.reduce((a, b) => (b.n < a.n ? b : a)); c.n++; // a conexão com menos frases na fila
  return (c.fila = c.fila.then(() => vozSint(c, texto, VOZ[quem] || 'en-US-AvaNeural'), () => vozSint(c, texto, VOZ[quem] || 'en-US-AvaNeural'))).finally(() => c.n--);
});
async function vozSint(c, texto, nome) {
  texto = String(texto || '').slice(0, 2000).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); // vai dentro de SSML
  for (let tent = 0; tent < 2; tent++) {
    try {
      if (c.tts && c.v !== nome) { c.tts.close(); c.tts = null; } // outra voz: refaz a conexão
      if (!c.tts) { c.tts = new MsEdgeTTS(); await c.tts.setMetadata(nome, /* só inglês: a multilíngue erra frase curta */ OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3); c.v = nome; }
      const chunks = [];
      for await (const p of c.tts.toStream(texto, { rate: 0.95 }).audioStream) chunks.push(p);
      if (chunks.length) return Buffer.concat(chunks);
    } catch {}
    c.tts?.close(); c.tts = null; // conexão caiu: reconecta uma vez
  }
  return null;
}
