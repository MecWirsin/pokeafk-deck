// Ponte da janela de Lives com o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lives', {
  onData: (cb) => ipcRenderer.on('lives:data', (_e, d) => cb(d)),
  refresh: () => ipcRenderer.send('lives:refresh'),
  watch: (platform, login) => ipcRenderer.send('lives:watch', { platform, login }),
  show: (key) => ipcRenderer.send('lives:show', { key }),
  close: (key) => ipcRenderer.send('lives:show', { key, close: true }),
});
