const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('calcAPI', {
  openFile: () => ipcRenderer.invoke('file:open'),
  saveFile: (content, defaultName, path, saveAs) =>
    ipcRenderer.invoke('file:save', { content, defaultName, path, saveAs }),
  exportPdf: (payload) => ipcRenderer.invoke('pdf:export', payload),
  setLang: (lang) => ipcRenderer.send('app:lang', lang),
  openData: () => ipcRenderer.invoke('data:open'),
  exportData: (payload) => ipcRenderer.invoke('data:export', payload),
});
