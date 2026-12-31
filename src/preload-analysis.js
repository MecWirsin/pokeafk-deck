// Ponte da janela 📊 Análise com o processo principal: só recebe os dados. Os do jogo têm de estar prontos antes dos scripts da página.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('analysis', {
  game: ipcRenderer.sendSync('analysis:game'),
  onInfo: (cb) => ipcRenderer.on('analysis:info', (_e, i) => cb(i)),
  onData: (cb) => ipcRenderer.on('analysis:data', (_e, d) => cb(d)),
  ready: () => ipcRenderer.send('analysis:ready'),
});
