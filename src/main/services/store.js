const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  LOCAL_APPDATA,
  STATE_FILE,
  CREDS_DIR,
  PROFILES_DIR,
  ensureAppDirs
} = require('./paths');

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function buildInitialState() {
  ensureAppDirs();
  const spaces = [];
  const instances = [];
  const sharedFolders = [];

  if (fs.existsSync('C:\\AGY-Projects')) {
    sharedFolders.push({
      id: makeId('dir'),
      path: 'C:\\AGY-Projects',
      label: 'AGY Projects'
    });
  }

  // Auto-discover existing AGY2 setup if present on the machine
  const legacyCred = path.join(LOCAL_APPDATA, 'Antigravity-Multi', 'cred-AGY2.xml');
  const primaryAgy = path.join(LOCAL_APPDATA, 'Programs', 'Antigravity', 'Antigravity.exe');
  if (fs.existsSync(legacyCred)) {
    const destCred = path.join(CREDS_DIR, 'cred-AGY2.xml');
    try {
      fs.copyFileSync(legacyCred, destCred);
    } catch (_) {}

    const agySpaceId = 'space_agy2';
    spaces.push({
      id: agySpaceId,
      name: 'Account 2 (AGY2)',
      mode: 'os_user',
      userName: 'AGY2',
      credFile: fs.existsSync(destCred) ? destCred : legacyCred,
      color: '#10B981',
      createdAt: new Date().toISOString()
    });

    instances.push({
      id: 'inst_antigravity_agy2',
      name: 'Antigravity 2',
      appName: 'Antigravity',
      spaceId: agySpaceId,
      mode: 'os_user',
      exePath: 'C:\\Users\\AGY2\\AppData\\Local\\Programs\\Antigravity\\Antigravity.exe',
      iconSourceExe: fs.existsSync(primaryAgy) ? primaryAgy : '',
      processName: 'Antigravity',
      extraArgs: '',
      createdAt: new Date().toISOString()
    });
  }

  // Default zero-UAC Fast Profile space for Chromium browsers & IDEs
  const fastDir = path.join(PROFILES_DIR, 'fast_work');
  if (!fs.existsSync(fastDir)) fs.mkdirSync(fastDir, { recursive: true });
  spaces.push({
    id: 'space_fast_work',
    name: 'Fast Profile (Browsers & IDE)',
    mode: 'fast_profile',
    profileDir: fastDir,
    color: '#3B82F6',
    createdAt: new Date().toISOString()
  });

  return {
    version: 1,
    settings: {
      autoCheckUpdates: true
    },
    spaces,
    instances,
    sharedFolders
  };
}

function loadState(stateFile = STATE_FILE) {
  ensureAppDirs();
  if (!fs.existsSync(stateFile)) {
    const initial = buildInitialState();
    saveState(initial, stateFile);
    return initial;
  }
  try {
    const raw = fs.readFileSync(stateFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.spaces)) parsed.spaces = [];
    if (!Array.isArray(parsed.instances)) parsed.instances = [];
    if (!Array.isArray(parsed.sharedFolders)) parsed.sharedFolders = [];
    if (!parsed.settings || typeof parsed.settings !== 'object') {
      parsed.settings = { autoCheckUpdates: true };
    }
    return parsed;
  } catch (_) {
    const initial = buildInitialState();
    saveState(initial, stateFile);
    return initial;
  }
}

function saveState(state, stateFile = STATE_FILE) {
  const dir = path.dirname(stateFile);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${stateFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmp, stateFile);
}

module.exports = {
  makeId,
  loadState,
  saveState
};
