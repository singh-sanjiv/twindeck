const fs = require('fs');
const path = require('path');
const os = require('os');

const LOCAL_APPDATA = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const APP_DATA_ROOT = path.join(LOCAL_APPDATA, 'TwinDeck');
const STATE_FILE = path.join(APP_DATA_ROOT, 'state.json');
const CREDS_DIR = path.join(APP_DATA_ROOT, 'creds');
const PROFILES_DIR = path.join(APP_DATA_ROOT, 'profiles');

function getDefaultSharedDir() {
  return fs.existsSync('C:\\AGY-Projects') ? 'C:\\AGY-Projects' : 'C:\\TwinDeck-Shared';
}

function getPsDir() {
  try {
    const { app } = require('electron');
    if (app && app.isPackaged) {
      return path.join(process.resourcesPath, 'ps');
    }
  } catch (_) {}
  return path.resolve(__dirname, '..', '..', '..', 'scripts', 'ps');
}

function getDesktopDir() {
  const standard = path.join(os.homedir(), 'Desktop');
  const oneDrive = path.join(os.homedir(), 'OneDrive', 'Desktop');
  if (fs.existsSync(oneDrive) && !fs.existsSync(standard)) return oneDrive;
  if (fs.existsSync(standard)) return standard;
  return oneDrive;
}

function ensureAppDirs() {
  for (const dir of [APP_DATA_ROOT, CREDS_DIR, PROFILES_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

module.exports = {
  LOCAL_APPDATA,
  APP_DATA_ROOT,
  STATE_FILE,
  CREDS_DIR,
  PROFILES_DIR,
  getDefaultSharedDir,
  getPsDir,
  getDesktopDir,
  ensureAppDirs
};
