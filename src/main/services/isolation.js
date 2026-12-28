const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFile, spawn } = require('child_process');
const {
  CREDS_DIR,
  PROFILES_DIR,
  getDefaultSharedDir,
  getPsDir,
  getDesktopDir
} = require('./paths');
const { makeId, loadState, saveState } = require('./store');
const { classifyExe } = require('./discovery');

function runElevatedPs(scriptName, argPairs) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(getPsDir(), scriptName);
    if (!fs.existsSync(scriptPath)) {
      return reject(new Error(`Helper script not found: ${scriptPath}`));
    }

    const resultFile = path.join(os.tmpdir(), `twindeck_res_${crypto.randomBytes(4).toString('hex')}.json`);
    const allArgs = [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', scriptPath,
      ...argPairs,
      '-ResultFile', resultFile
    ];

    const escapedList = allArgs.map((a) => `'${String(a).replace(/'/g, "''")}'`).join(',');
    const cmd = `Start-Process powershell.exe -Verb RunAs -Wait -ArgumentList @(${escapedList})`;

    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { windowsHide: true }, (err) => {
      if (fs.existsSync(resultFile)) {
        try {
          const text = fs.readFileSync(resultFile, 'utf8').replace(/^\uFEFF/, '');
          fs.unlinkSync(resultFile);
          const data = JSON.parse(text);
          if (data.ok) return resolve(data);
          return reject(new Error(data.error || 'Elevated operation failed.'));
        } catch (parseErr) {
          return reject(new Error(`Failed to read helper output: ${parseErr.message}`));
        }
      }
      if (err) {
        return reject(new Error('Administrator permission (UAC) was cancelled or failed.'));
      }
      reject(new Error('Operation was cancelled before completion.'));
    });
  });
}

async function createSpace({ name, mode, userName, password, color }) {
  const state = loadState();
  const cleanName = (name || '').trim();
  if (!cleanName) throw new Error('Space name is required.');

  if (mode === 'fast_profile') {
    const id = makeId('space');
    const safeSlug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || id;
    const profileDir = path.join(PROFILES_DIR, `${safeSlug}_${crypto.randomBytes(2).toString('hex')}`);
    fs.mkdirSync(profileDir, { recursive: true });

    const space = {
      id,
      name: cleanName,
      mode: 'fast_profile',
      profileDir,
      color: color || '#3B82F6',
      createdAt: new Date().toISOString()
    };
    state.spaces.push(space);
    saveState(state);
    return { space, state };
  }

  const safeUser =
    (userName || '').trim() ||
    cleanName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 14) ||
    `Twin${Date.now().toString().slice(-4)}`;

  if (!/^[a-zA-Z][a-zA-Z0-9_-]{1,18}$/.test(safeUser)) {
    throw new Error('Windows username must start with a letter and use only letters, numbers, - or _ (2–19 chars).');
  }

  const pass = (password || '').trim() || 'Twin@2026';
  if (pass.length < 4) throw new Error('Password must be at least 4 characters.');

  const credFile = path.join(CREDS_DIR, `cred-${safeUser}.xml`);
  const sharedDir = state.sharedFolders[0]?.path || getDefaultSharedDir();

  await runElevatedPs('create-space.ps1', [
    '-UserName', safeUser,
    '-DisplayName', cleanName,
    '-Password', pass,
    '-CredOutPath', credFile,
    '-SharedDir', sharedDir
  ]);

  if (!state.sharedFolders.some((f) => f.path.toLowerCase() === sharedDir.toLowerCase())) {
    state.sharedFolders.push({
      id: makeId('dir'),
      path: sharedDir,
      label: path.basename(sharedDir)
    });
  }

  const space = {
    id: makeId('space'),
    name: cleanName,
    mode: 'os_user',
    userName: safeUser,
    credFile,
    color: color || '#10B981',
    createdAt: new Date().toISOString()
  };
  state.spaces.push(space);
  saveState(state);
  return { space, state };
}

async function addInstance({ spaceId, displayName, appName, exePath, installerPath, extraArgs, relExe }) {
  const state = loadState();
  const space = state.spaces.find((s) => s.id === spaceId);
  if (!space) throw new Error('Selected Space not found.');
  if (!exePath) throw new Error('Application executable path is required.');

  const meta = classifyExe(exePath);
  const label = (displayName || `${appName || path.basename(exePath, '.exe')} — ${space.name}`).trim();

  if (space.mode === 'fast_profile') {
    const appSlug = (appName || meta.processName).toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const appProfileDir = path.join(space.profileDir, appSlug);
    if (!fs.existsSync(appProfileDir)) fs.mkdirSync(appProfileDir, { recursive: true });

    const inst = {
      id: makeId('inst'),
      name: label,
      appName: appName || path.basename(exePath, '.exe'),
      spaceId: space.id,
      mode: 'fast_profile',
      exePath,
      iconSourceExe: exePath,
      profileDir: appProfileDir,
      processName: meta.processName,
      extraArgs: extraArgs || '',
      createdAt: new Date().toISOString()
    };
    state.instances.push(inst);
    saveState(state);
    return { instance: inst, state };
  }

  let targetExe = exePath;
  if (meta.installScope === 'user') {
    const expectedRel = relExe || meta.relExe;
    const targetUserExe = expectedRel ? path.join(`C:\\Users\\${space.userName}`, expectedRel) : '';

    if (installerPath && fs.existsSync(installerPath)) {
      const res = await runElevatedPs('install-app-in-space.ps1', [
        '-UserName', space.userName,
        '-CredFile', space.credFile,
        '-InstallerPath', installerPath,
        '-ExpectedRelExe', expectedRel || ''
      ]);
      targetExe = res.installedExe || targetUserExe || exePath;
    } else if (targetUserExe) {
      targetExe = targetUserExe;
    }
  }

  const inst = {
    id: makeId('inst'),
    name: label,
    appName: appName || path.basename(exePath, '.exe'),
    spaceId: space.id,
    mode: 'os_user',
    exePath: targetExe,
    iconSourceExe: fs.existsSync(exePath) ? exePath : '',
    processName: meta.processName,
    extraArgs: extraArgs || '',
    createdAt: new Date().toISOString()
  };
  state.instances.push(inst);
  saveState(state);
  return { instance: inst, state };
}

function launchInstance(instanceId) {
  return new Promise((resolve, reject) => {
    const state = loadState();
    const inst = state.instances.find((i) => i.id === instanceId);
    if (!inst) return reject(new Error('App instance not found.'));
    const space = state.spaces.find((s) => s.id === inst.spaceId);
    if (!space) return reject(new Error('Space for this app not found.'));

    const workDir = state.sharedFolders[0]?.path || getDefaultSharedDir();

    if (inst.mode === 'fast_profile') {
      if (!fs.existsSync(inst.exePath)) {
        return reject(new Error(`Executable not found: ${inst.exePath}`));
      }
      const args = [`--user-data-dir=${inst.profileDir}`];
      if (inst.extraArgs) args.push(...inst.extraArgs.split(/\s+/).filter(Boolean));
      const child = spawn(inst.exePath, args, {
        detached: true,
        stdio: 'ignore',
        cwd: fs.existsSync(workDir) ? workDir : undefined
      });
      child.unref();
      return resolve({ ok: true, mode: 'fast_profile' });
    }

    const launcherPs = path.join(getPsDir(), 'launch-os-app.ps1');
    if (!fs.existsSync(launcherPs)) {
      return reject(new Error(`Launcher script missing: ${launcherPs}`));
    }

    const psArgs = [
      '-NoProfile',
      '-WindowStyle', 'Hidden',
      '-ExecutionPolicy', 'Bypass',
      '-File', launcherPs,
      '-UserName', space.userName,
      '-ExePath', inst.exePath,
      '-CredFile', space.credFile,
      '-WorkDir', workDir
    ];
    if (inst.extraArgs) psArgs.push('-ExtraArgs', inst.extraArgs);

    const child = spawn('powershell.exe', psArgs, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true
    });
    child.unref();
    resolve({ ok: true, mode: 'os_user' });
  });
}

function createDesktopShortcut(instanceId) {
  return new Promise((resolve, reject) => {
    const state = loadState();
    const inst = state.instances.find((i) => i.id === instanceId);
    if (!inst) return reject(new Error('Instance not found.'));
    const space = state.spaces.find((s) => s.id === inst.spaceId);
    if (!space) return reject(new Error('Space not found.'));

    const desktop = getDesktopDir();
    const safeName = inst.name.replace(/[<>:"/\\|?*]/g, '').trim() || 'TwinDeck App';
    const lnkPath = path.join(desktop, `${safeName}.lnk`);
    const workDir = state.sharedFolders[0]?.path || getDefaultSharedDir();
    const iconExe = inst.iconSourceExe && fs.existsSync(inst.iconSourceExe) ? inst.iconSourceExe : inst.exePath;

    let targetPath = '';
    let argumentsStr = '';
    let windowStyle = 1;

    if (inst.mode === 'fast_profile') {
      targetPath = inst.exePath;
      argumentsStr = `--user-data-dir="${inst.profileDir}"${inst.extraArgs ? ` ${inst.extraArgs}` : ''}`;
    } else {
      const launcherPs = path.join(getPsDir(), 'launch-os-app.ps1');
      targetPath = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
      argumentsStr = `-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "${launcherPs}" -UserName "${space.userName}" -ExePath "${inst.exePath}" -CredFile "${space.credFile}" -WorkDir "${workDir}"`;
      if (inst.extraArgs) argumentsStr += ` -ExtraArgs "${inst.extraArgs}"`;
      windowStyle = 7;
    }

    const psCmd = `
      $wsh = New-Object -ComObject WScript.Shell
      $sc = $wsh.CreateShortcut('${lnkPath.replace(/'/g, "''")}')
      $sc.TargetPath = '${targetPath.replace(/'/g, "''")}'
      $sc.Arguments = '${argumentsStr.replace(/'/g, "''")}'
      $sc.WorkingDirectory = '${workDir.replace(/'/g, "''")}'
      $sc.IconLocation = '${iconExe.replace(/'/g, "''")},0'
      $sc.Description = 'TwinDeck: ${safeName.replace(/'/g, "''")}'
      $sc.WindowStyle = ${windowStyle}
      $sc.Save()
    `;

    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psCmd], { windowsHide: true }, (err) => {
      if (err) return reject(new Error(`Failed to create Desktop shortcut: ${err.message}`));
      resolve({ ok: true, shortcutPath: lnkPath });
    });
  });
}

function deleteInstance(instanceId) {
  const state = loadState();
  state.instances = state.instances.filter((i) => i.id !== instanceId);
  saveState(state);
  return state;
}

async function deleteSpace(spaceId, removeWindowsAccount) {
  const state = loadState();
  const space = state.spaces.find((s) => s.id === spaceId);
  if (!space) throw new Error('Space not found.');

  if (space.mode === 'os_user' && removeWindowsAccount) {
    await runElevatedPs('delete-space.ps1', ['-UserName', space.userName]);
  }
  if (space.mode === 'os_user' && space.credFile && fs.existsSync(space.credFile) && space.credFile.startsWith(CREDS_DIR)) {
    try { fs.unlinkSync(space.credFile); } catch (_) {}
  }
  if (space.mode === 'fast_profile' && space.profileDir && fs.existsSync(space.profileDir)) {
    try { fs.rmSync(space.profileDir, { recursive: true, force: true }); } catch (_) {}
  }

  state.instances = state.instances.filter((i) => i.spaceId !== spaceId);
  state.spaces = state.spaces.filter((s) => s.id !== spaceId);
  saveState(state);
  return state;
}

async function addSharedFolder(folderPath) {
  if (!folderPath) throw new Error('Folder path is required.');
  const state = loadState();
  await runElevatedPs('grant-folder.ps1', ['-FolderPath', folderPath]);
  if (!state.sharedFolders.some((f) => f.path.toLowerCase() === folderPath.toLowerCase())) {
    state.sharedFolders.push({
      id: makeId('dir'),
      path: folderPath,
      label: path.basename(folderPath) || folderPath
    });
    saveState(state);
  }
  return state;
}

function removeSharedFolder(folderId) {
  const state = loadState();
  state.sharedFolders = state.sharedFolders.filter((f) => f.id !== folderId);
  saveState(state);
  return state;
}

function updateSettings(patch) {
  const state = loadState();
  state.settings = { ...state.settings, ...patch };
  saveState(state);
  return state;
}

module.exports = {
  createSpace,
  addInstance,
  launchInstance,
  createDesktopShortcut,
  deleteInstance,
  deleteSpace,
  addSharedFolder,
  removeSharedFolder,
  updateSettings
};
