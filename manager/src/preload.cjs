'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('palisade', {
  snapshot: () => ipcRenderer.invoke('snapshot'),
  command: (name, value) => ipcRenderer.invoke('command', name, value),
  onState: callback => { ipcRenderer.on('state', (_event, state) => callback(state)); }
});
