// What the page may ask of the app, see src/play/host.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('app', { quit: () => ipcRenderer.send('quit') });
