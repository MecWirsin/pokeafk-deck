// Ponte da tela 🧩 Scripts com o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('scripts', {
  onData: (cb) => ipcRenderer.on('scripts:data', (_e, d) => cb(d)),
  send: (type, payload = {}) => ipcRenderer.send('scripts:action', { ...payload, type }),
});
