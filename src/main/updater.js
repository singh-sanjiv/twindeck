const { app } = require('electron');
const { autoUpdater } = require('electron-updater');
const { loadState } = require('./services/store');

let currentWindow = null;
let lastStatus = {
  state: 'idle',
  version: app.getVersion(),
  isPackaged: app.isPackaged,
  message: app.isPackaged ? 'Ready to check for updates.' : 'Running in dev mode (GitHub Releases auto-update activates in packaged builds).'
};

function emitStatus(patch) {
  lastStatus = {
    ...lastStatus,
    ...patch,
    version: app.getVersion(),
    isPackaged: app.isPackaged
  };
  if (currentWindow && !currentWindow.isDestroyed()) {
    currentWindow.webContents.send('updater:status', lastStatus);
  }
}

function initUpdater(win) {
  currentWindow = win;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    emitStatus({ state: 'checking', message: 'Checking GitHub Releases for updates...' });
  });

  autoUpdater.on('update-available', (info) => {
    emitStatus({
      state: 'available',
      availableVersion: info.version,
      releaseNotes: typeof info.releaseNotes === 'string' ? info.releaseNotes : '',
      message: `Version ${info.version} is available.`
    });
  });

  autoUpdater.on('update-not-available', () => {
    emitStatus({
      state: 'up-to-date',
      message: `TwinDeck v${app.getVersion()} is up to date.`
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    emitStatus({
      state: 'downloading',
      percent: Math.round(progress.percent || 0),
      message: `Downloading update... ${Math.round(progress.percent || 0)}%`
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    emitStatus({
      state: 'downloaded',
      availableVersion: info.version,
      percent: 100,
      message: `Version ${info.version} downloaded. Restart TwinDeck to install.`
    });
  });

  autoUpdater.on('error', (err) => {
    emitStatus({
      state: 'error',
      message: err?.message ? `Update check failed: ${err.message}` : 'Unable to reach GitHub Releases.'
    });
  });

  // Auto-check 5s after startup when packaged & enabled in settings
  const state = loadState();
  if (app.isPackaged && state.settings?.autoCheckUpdates !== false) {
    setTimeout(() => {
      checkForUpdates().catch(() => {});
    }, 5000);
  }
}

async function checkForUpdates() {
  if (!app.isPackaged) {
    emitStatus({
      state: 'dev-mode',
      message: `Dev build v${app.getVersion()} — build or install a GitHub Release to enable live auto-updates.`
    });
    return lastStatus;
  }
  await autoUpdater.checkForUpdates();
  return lastStatus;
}

async function downloadUpdate() {
  if (!app.isPackaged) return lastStatus;
  await autoUpdater.downloadUpdate();
  return lastStatus;
}

function quitAndInstall() {
  if (!app.isPackaged) return;
  autoUpdater.quitAndInstall(false, true);
}

function getUpdaterStatus() {
  return lastStatus;
}

module.exports = {
  initUpdater,
  checkForUpdates,
  downloadUpdate,
  quitAndInstall,
  getUpdaterStatus
};
