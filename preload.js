const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  onFileNew: (callback) => {
    ipcRenderer.on('file-new', () => callback());
  },
  onFileOpened: (callback) => {
    ipcRenderer.on('file-opened', (_event, data) => callback(data));
  },
  onFileSaved: (callback) => {
    ipcRenderer.on('file-saved', (_event, filePath) => callback(filePath));
  },
  notifyContentModified: () => {
    ipcRenderer.send('content-modified');
  },
  getFilePath: () => {
    return ipcRenderer.invoke('get-file-path');
  }
});
