// Ponte do tutorial com o processo principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tour', {
  rect: (options) => ipcRenderer.invoke('tour:rect', options),
  end: () => ipcRenderer.send('tour:end'),
});
