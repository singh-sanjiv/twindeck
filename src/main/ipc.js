const { app, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { loadState } = require('./services/store');
const { detectInstalledApps, classifyExe } = require('./services/discovery');
const { getRunningProcesses } = require('./services/processes');
const isolation = require('./services/isolation');
const updater = require('./updater');
const pkg = require('../../package.json');

const iconCache = new Map();

async function resolveIcon(exePath) {
  if (!exePath || !fs.existsSync(exePath)) return '';
  const key = exePath.toLowerCase();
  if (iconCache.has(key)) return iconCache.get(key);
  try {
    const img = await app.getFileIcon(exePath, { size: 'normal' });
    const dataUrl = img.toDataURL();
    iconCache.set(key, dataUrl);
    return dataUrl;
  } catch (_) {
    return '';
  }
}

function registerIpcHandlers(getMainWindow) {
  ipcMain.on('win:minimize', () => getMainWindow()?.minimize());
  ipcMain.on('win:maximize', () => {
    const win = getMainWindow();
    if (!win) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });
  ipcMain.on('win:close', () => getMainWindow()?.close());

  ipcMain.handle('app:info', () => ({
    name: 'TwinDeck',
    version: app.getVersion(),
    isPackaged: app.isPackaged,
    repoUrl: pkg.homepage ? pkg.homepage.replace(/#readme$/, '') : 'https://github.com/singh-sanjiv/twindeck',
    electronVersion: process.versions.electron,
    platform: process.platform
  }));

  ipcMain.handle('state:get', async () => {
    const state = loadState();
    const icons = {};
    for (const inst of state.instances) {
      const src = inst.iconSourceExe || inst.exePath;
      if (src) icons[inst.id] = await resolveIcon(src);
    }
    return { state, icons };
  });

  ipcMain.handle('settings:update', (_, patch) => isolation.updateSettings(patch));

  ipcMain.handle('apps:detect', async () => {
    const apps = detectInstalledApps();
    return Promise.all(
      apps.map(async (a) => ({
        ...a,
        icon: await resolveIcon(a.exePath)
      }))
    );
  });

  ipcMain.handle('apps:running', () => getRunningProcesses());
  ipcMain.handle('apps:icon', (_, exePath) => resolveIcon(exePath));

  ipcMain.handle('dialog:exe', async (_, title) => {
    const res = await dialog.showOpenDialog(getMainWindow(), {
      title: title || 'Select Windows Application (.exe)',
      properties: ['openFile'],
      filters: [{ name: 'Windows Executables', extensions: ['exe'] }]
    });
    if (res.canceled || !res.filePaths.length) return null;
    const exePath = res.filePaths[0];
    const meta = classifyExe(exePath);
    const icon = await resolveIcon(exePath);
    return {
      exePath,
      name: path.basename(exePath, path.extname(exePath)),
      icon,
      ...meta
    };
  });

  ipcMain.handle('dialog:folder', async (_, title) => {
    const res = await dialog.showOpenDialog(getMainWindow(), {
      title: title || 'Select Shared Folder',
      properties: ['openDirectory']
    });
    if (res.canceled || !res.filePaths.length) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('shell:openPath', async (_, targetPath) => {
    if (targetPath && fs.existsSync(targetPath)) {
      await shell.openPath(targetPath);
      return true;
    }
    return false;
  });

  ipcMain.handle('shell:openExternal', async (_, url) => {
    if (typeof url === 'string' && /^https:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('space:create', (_, payload) => isolation.createSpace(payload));
  ipcMain.handle('space:delete', (_, payload) => isolation.deleteSpace(payload.spaceId, Boolean(payload.removeWindowsAccount)));
  ipcMain.handle('instance:add', (_, payload) => isolation.addInstance(payload));
  ipcMain.handle('instance:launch', (_, instanceId) => isolation.launchInstance(instanceId));
  ipcMain.handle('instance:delete', (_, instanceId) => isolation.deleteInstance(instanceId));
  ipcMain.handle('instance:shortcut', (_, instanceId) => isolation.createDesktopShortcut(instanceId));
  ipcMain.handle('folder:add', (_, folderPath) => isolation.addSharedFolder(folderPath));
  ipcMain.handle('folder:remove', (_, folderId) => isolation.removeSharedFolder(folderId));

  // Auto-updater IPC
  ipcMain.handle('updater:status', () => updater.getUpdaterStatus());
  ipcMain.handle('updater:check', () => updater.checkForUpdates());
  ipcMain.handle('updater:download', () => updater.downloadUpdate());
  ipcMain.on('updater:install', () => updater.quitAndInstall());
}

module.exports = { registerIpcHandlers };
