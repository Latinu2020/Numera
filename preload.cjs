const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('calcAPI', {
  openFile: () => ipcRenderer.invoke('file:open'),
  saveFile: (content, defaultName) =>
    ipcRenderer.invoke('file:save', { content, defaultName }),
  openData: () => ipcRenderer.invoke('data:open'),
  exportData: (payload) => ipcRenderer.invoke('data:export', payload),
});
