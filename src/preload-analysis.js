// Ponte da janela 📊 Análise com o processo principal: só recebe os dados.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('analysis', {
  onData: (cb) => ipcRenderer.on('analysis:data', (_e, d) => cb(d)),
  ready: () => ipcRenderer.send('analysis:ready'),
});
