// Ponte das caixas de aviso com o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('box', {
  get: () => ipcRenderer.invoke('box:get'),
  ready: (height) => ipcRenderer.send('box:ready', height),
  answer: (n) => ipcRenderer.send('box:answer', n),
});
