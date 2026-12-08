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
