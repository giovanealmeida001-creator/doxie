// Ponte mínima entre o app e a versão de PC: mostrar/esconder a legenda e deixar as palavras clicáveis.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  overlay: on => ipcRenderer.send('overlay', !!on),
  clickable: on => ipcRenderer.send('clickable', !!on),
  drag: on => ipcRenderer.send('drag', !!on),
  voz: (texto, quem) => ipcRenderer.invoke('voz:falar', String(texto), quem),
  lembrete: l => ipcRenderer.invoke('lembrete', l),
  acordado: on => ipcRenderer.send('acordado', !!on),
  video: {
    pick: () => ipcRenderer.invoke('video:pick'),
    open: src => ipcRenderer.invoke('video:open', src),
    stremio: () => ipcRenderer.invoke('video:stremio'),
    prepare: src => ipcRenderer.invoke('video:prepare', src),
    seek: t => ipcRenderer.send('video:seek', +t),
    keyframe: (token, t) => ipcRenderer.invoke('video:keyframe', token, +t),
    stop: () => ipcRenderer.send('video:stop'),
    on: cb => ipcRenderer.on('video', (_e, type, data) => cb(type, data)),
  },
});
