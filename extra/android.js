// Só no APK: o WebView do Android não tem speechSynthesis; isto o imita usando a voz do Android (ponte DoxieVoz)
(() => {
  if (window.speechSynthesis || !window.DoxieVoz) return;
  let n = 0; const fila = new Map();
  window.__vozFim = id => { const u = fila.get(id); fila.delete(id); synth.speaking = fila.size > 0; u?.onend?.({}); };
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t || ''; this.lang = 'en-US'; this.rate = 1; this.voice = null; } };
  const synth = window.speechSynthesis = {
    speaking: false, paused: false, pending: false,
    speak(u) {
      const id = ++n; fila.set(id, u); synth.speaking = true;
      if (!DoxieVoz.fala(id, u.text, u.voice?.lang || u.lang, u.rate)) { fila.delete(id); setTimeout(() => u.onerror?.({ error: 'synthesis-unavailable' })); }
      else setTimeout(() => u.onstart?.({}));
    },
    cancel() { fila.clear(); synth.speaking = false; DoxieVoz.para(); },
    pause() { synth.paused = true; DoxieVoz.para(); },
    resume() { synth.paused = false; },
    getVoices: () => [],
    addEventListener() {}, removeEventListener() {}, onvoiceschanged: null
  };
})();

// Cor do tema para o fundo atrás das barras do Android (muda junto quando a pessoa troca a Aparência)
(() => {
  if (!window.DoxieVoz?.cor) return;
  let ultima = '';
  const manda = () => {
    const c = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || getComputedStyle(document.body || document.documentElement).backgroundColor;
    if (c === ultima) return; ultima = c;
    const cv = document.createElement('canvas').getContext('2d'); cv.fillStyle = c; const h = cv.fillStyle; // normaliza para #rrggbb
    const m = /^#(..)(..)(..)$/.exec(h); if (m) DoxieVoz.cor(parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16));
  };
  addEventListener('DOMContentLoaded', () => { manda(); new MutationObserver(manda).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] }); });
})();

// Tela acesa enquanto toca áudio (aula de gramática, narração do texto, explicação animada, voz do Android).
// Quando para, espera 1 min antes de deixar a tela apagar sozinha de novo.
(() => {
  if (!window.DoxieVoz?.acordado) return;
  const tocando = new Set(); let aceso = false, timer;
  const atualiza = () => {
    const agora = tocando.size > 0 || window.speechSynthesis?.speaking;
    clearTimeout(timer);
    if (agora && !aceso) { aceso = true; DoxieVoz.acordado(true); }
    else if (!agora && aceso) timer = setTimeout(() => { aceso = false; DoxieVoz.acordado(false); }, 60000);
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (!this.__doxie) {
      this.__doxie = true;
      this.addEventListener('playing', () => { tocando.add(this); atualiza(); });
      for (const ev of ['pause', 'ended', 'emptied', 'error']) this.addEventListener(ev, () => { tocando.delete(this); atualiza(); });
    }
    return play.apply(this, arguments);
  };
  setInterval(atualiza, 5000); // pega a voz do Android começando e terminando
})();
