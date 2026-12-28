const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const { registerIpcHandlers } = require('./ipc');
const { initUpdater } = require('./updater');

let mainWindow = null;

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function resolveAppIcon() {
  const icoPath = path.resolve(__dirname, '..', '..', 'assets', 'icon.ico');
  return fs.existsSync(icoPath) ? icoPath : undefined;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1140,
    height: 750,
    minWidth: 880,
    minHeight: 580,
    frame: false,
    icon: resolveAppIcon(),
    backgroundColor: '#0E1014',
    show: false,
    webPreferences: {
      preload: path.resolve(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadFile(path.resolve(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  initUpdater(mainWindow);
}

app.whenReady().then(() => {
  registerIpcHandlers(() => mainWindow);
  createWindow();
});

app.on('window-all-closed', () => {
  app.quit();
});
