// Ponte da janela de Lives com o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lives', {
  onData: (cb) => ipcRenderer.on('lives:data', (_e, d) => cb(d)),
  refresh: () => ipcRenderer.send('lives:refresh'),
  send: (type, msg) => ipcRenderer.send('lives:action', { ...msg, type }),
});
