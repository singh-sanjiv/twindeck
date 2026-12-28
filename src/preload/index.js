const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('twindeck', {
  // Window controls
  minimize: () => ipcRenderer.send('win:minimize'),
  maximize: () => ipcRenderer.send('win:maximize'),
  close: () => ipcRenderer.send('win:close'),

  // App metadata & settings
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getState: () => ipcRenderer.invoke('state:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),

  // Discovery & icons
  detectApps: () => ipcRenderer.invoke('apps:detect'),
  getRunning: () => ipcRenderer.invoke('apps:running'),
  getFileIcon: (exePath) => ipcRenderer.invoke('apps:icon', exePath),

  // Native dialogs & shell
  browseExe: (title) => ipcRenderer.invoke('dialog:exe', title),
  browseFolder: (title) => ipcRenderer.invoke('dialog:folder', title),
  openPath: (targetPath) => ipcRenderer.invoke('shell:openPath', targetPath),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),

  // Spaces & Instances
  createSpace: (payload) => ipcRenderer.invoke('space:create', payload),
  deleteSpace: (payload) => ipcRenderer.invoke('space:delete', payload),
  addInstance: (payload) => ipcRenderer.invoke('instance:add', payload),
  launchInstance: (instanceId) => ipcRenderer.invoke('instance:launch', instanceId),
  deleteInstance: (instanceId) => ipcRenderer.invoke('instance:delete', instanceId),
  pinShortcut: (instanceId) => ipcRenderer.invoke('instance:shortcut', instanceId),

  // Shared Folders
  addSharedFolder: (folderPath) => ipcRenderer.invoke('folder:add', folderPath),
  removeSharedFolder: (folderId) => ipcRenderer.invoke('folder:remove', folderId),

  // Auto-Updater (GitHub Releases)
  getUpdaterStatus: () => ipcRenderer.invoke('updater:status'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.send('updater:install'),
  onUpdaterStatus: (callback) => {
    const listener = (_, status) => callback(status);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  }
});
