const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('yubsub', {
  getDefaultOutputDir: () => ipcRenderer.invoke('get-default-output-dir'),
  selectOutputFolder: () => ipcRenderer.invoke('select-output-folder'),
  selectLocalFiles: () => ipcRenderer.invoke('select-local-files'),
  openFolder: (folderPath) => ipcRenderer.invoke('open-folder', folderPath),
  showItemInFolder: (filePath) => ipcRenderer.invoke('show-item-in-folder', filePath),
  inspectUrl: (url) => ipcRenderer.invoke('inspect-url', url),
  downloadTrack: (payload) => ipcRenderer.invoke('download-track', payload),
  convertLocalFile: (payload) => ipcRenderer.invoke('convert-local-file', payload),
  createZipArchive: (payload) => ipcRenderer.invoke('create-zip-archive', payload),
  onProgress: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('job-progress', listener);
    return () => ipcRenderer.removeListener('job-progress', listener);
  },
});
