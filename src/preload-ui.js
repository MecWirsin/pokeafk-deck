// Ponte entre a interface do deck (ui/index.html) e o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('deck', {
  send: (type, payload = {}) => ipcRenderer.send('deck:action', { ...payload, type }),
  onState: (cb) => ipcRenderer.on('deck:state', (_e, s) => cb(s)),
  onMetrics: (cb) => ipcRenderer.on('deck:metrics', (_e, m) => cb(m)),
  onRename: (cb) => ipcRenderer.on('deck:rename', (_e, i) => cb(i)),
});
