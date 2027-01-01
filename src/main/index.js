const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { inspectUrl, downloadTrack, convertLocalFile, createZipArchive } = require('./downloader');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 960,
    minHeight: 680,
    title: 'WAVDROP',
    icon: path.join(__dirname, '../renderer/assets/icon.png'),
    backgroundColor: '#0e0f11',
    frame: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC Handlers
ipcMain.handle('get-default-output-dir', () => {
  return path.join(app.getPath('music'), 'WAVDROP');
});

ipcMain.handle('select-output-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory', 'createDirectory'],
    title: 'Choose Output Folder',
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('select-local-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    title: 'Select Audio Files to Convert',
    filters: [
      { name: 'Audio Files', extensions: ['mp3', 'wav', 'flac', 'm4a', 'ogg', 'aac', 'wma', 'webm'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (result.canceled) return [];
  return result.filePaths;
});

ipcMain.handle('open-folder', async (_event, folderPath) => {
  if (folderPath) {
    await shell.openPath(folderPath);
  }
});

ipcMain.handle('show-item-in-folder', (_event, filePath) => {
  if (filePath) {
    shell.showItemInFolder(filePath);
  }
});

ipcMain.handle('inspect-url', async (_event, url) => {
  return inspectUrl(url);
});

ipcMain.handle('download-track', async (event, payload) => {
  const { jobId, track, format, quality, outputDir, playlistFolder } = payload;
  return downloadTrack({
    track,
    format,
    quality,
    outputDir,
    playlistFolder,
    onProgress: (progress) => {
      event.sender.send('job-progress', { jobId, ...progress });
    },
  });
});

ipcMain.handle('convert-local-file', async (event, payload) => {
  const { jobId, inputPath, format, outputDir, metadata } = payload;
  return convertLocalFile({
    inputPath,
    format,
    outputDir,
    metadata,
    onProgress: (progress) => {
      event.sender.send('job-progress', { jobId, ...progress });
    },
  });
});

ipcMain.handle('create-zip-archive', async (_event, payload) => {
  return createZipArchive(payload);
});
