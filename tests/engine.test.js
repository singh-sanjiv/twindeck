const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { classifyExe, expandEnv } = require('../src/main/services/discovery');
const { loadState, saveState, makeId } = require('../src/main/services/store');
const { getPsDir } = require('../src/main/services/paths');

test('classifyExe identifies machine-scoped Program Files executables', () => {
  const meta = classifyExe('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Users\\Alice');
  assert.equal(meta.installScope, 'machine');
  assert.equal(meta.supportsFastProfile, true);
  assert.equal(meta.processName, 'chrome');
  assert.equal(meta.relExe, '');
});

test('classifyExe identifies user-scoped AppData executables and relative path', () => {
  const meta = classifyExe('C:\\Users\\Alice\\AppData\\Local\\Programs\\Antigravity\\Antigravity.exe', 'C:\\Users\\Alice');
  assert.equal(meta.installScope, 'user');
  assert.equal(meta.supportsFastProfile, false);
  assert.equal(meta.processName, 'antigravity');
  assert.equal(meta.relExe, 'AppData\\Local\\Programs\\Antigravity\\Antigravity.exe');
});

test('expandEnv expands known Windows environment tokens', () => {
  process.env.TWINDECK_TEST_VAR = 'C:\\CustomRoot';
  assert.equal(expandEnv('%TWINDECK_TEST_VAR%\\app.exe'), 'C:\\CustomRoot\\app.exe');
  delete process.env.TWINDECK_TEST_VAR;
});

test('store saves and loads state atomically', () => {
  const tmpFile = path.join(os.tmpdir(), `twindeck_state_test_${Date.now()}.json`);
  try {
    const sample = {
      version: 1,
      settings: { autoCheckUpdates: false },
      spaces: [{ id: makeId('space'), name: 'Work', mode: 'fast_profile' }],
      instances: [],
      sharedFolders: []
    };
    saveState(sample, tmpFile);
    const loaded = loadState(tmpFile);
    assert.equal(loaded.spaces.length, 1);
    assert.equal(loaded.spaces[0].name, 'Work');
    assert.equal(loaded.settings.autoCheckUpdates, false);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('all required PowerShell helper scripts exist in scripts/ps', () => {
  const psDir = getPsDir();
  for (const name of [
    'create-space.ps1',
    'delete-space.ps1',
    'grant-folder.ps1',
    'install-app-in-space.ps1',
    'launch-os-app.ps1'
  ]) {
    assert.equal(fs.existsSync(path.join(psDir, name)), true, `Missing helper: ${name}`);
  }
});
