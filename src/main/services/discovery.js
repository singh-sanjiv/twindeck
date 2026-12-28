const fs = require('fs');
const path = require('path');
const os = require('os');

const CHROMIUM_FAST_PROFILE_EXES = new Set([
  'chrome.exe',
  'brave.exe',
  'msedge.exe',
  'opera.exe',
  'vivaldi.exe',
  'code.exe',
  'cursor.exe',
  'windsurf.exe'
]);

const KNOWN_APP_CANDIDATES = [
  {
    name: 'Antigravity',
    category: 'AI & Dev',
    paths: ['%LOCALAPPDATA%\\Programs\\Antigravity\\Antigravity.exe'],
    installer: '%LOCALAPPDATA%\\antigravity-updater\\installer.exe',
    relExe: 'AppData\\Local\\Programs\\Antigravity\\Antigravity.exe'
  },
  {
    name: 'VS Code',
    category: 'AI & Dev',
    paths: [
      '%LOCALAPPDATA%\\Programs\\Microsoft VS Code\\Code.exe',
      'C:\\Program Files\\Microsoft VS Code\\Code.exe'
    ],
    relExe: 'AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe'
  },
  {
    name: 'Cursor',
    category: 'AI & Dev',
    paths: ['%LOCALAPPDATA%\\Programs\\cursor\\Cursor.exe'],
    relExe: 'AppData\\Local\\Programs\\cursor\\Cursor.exe'
  },
  {
    name: 'Google Chrome',
    category: 'Browser',
    paths: [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
    ]
  },
  {
    name: 'Brave Browser',
    category: 'Browser',
    paths: [
      'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
      'C:\\Program Files (x86)\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
      '%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\Application\\brave.exe'
    ]
  },
  {
    name: 'Microsoft Edge',
    category: 'Browser',
    paths: [
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
    ]
  },
  {
    name: 'Opera GX',
    category: 'Browser',
    paths: ['%LOCALAPPDATA%\\Programs\\Opera GX\\opera.exe']
  },
  {
    name: 'Discord',
    category: 'Messaging',
    paths: ['%LOCALAPPDATA%\\Discord\\Update.exe'],
    extraArgs: '--processStart Discord.exe'
  },
  {
    name: 'Telegram Desktop',
    category: 'Messaging',
    paths: [
      '%APPDATA%\\Telegram Desktop\\Telegram.exe',
      'C:\\Program Files\\Telegram Desktop\\Telegram.exe'
    ]
  },
  {
    name: 'Slack',
    category: 'Messaging',
    paths: [
      '%LOCALAPPDATA%\\slack\\slack.exe',
      'C:\\Program Files\\Slack\\slack.exe'
    ]
  },
  {
    name: 'Spotify',
    category: 'Media',
    paths: ['%APPDATA%\\Spotify\\Spotify.exe']
  },
  {
    name: 'LM Studio',
    category: 'AI & Dev',
    paths: ['%LOCALAPPDATA%\\Programs\\LM Studio\\LM Studio.exe'],
    relExe: 'AppData\\Local\\Programs\\LM Studio\\LM Studio.exe'
  },
  {
    name: 'AnythingLLM',
    category: 'AI & Dev',
    paths: ['%LOCALAPPDATA%\\Programs\\AnythingLLM\\AnythingLLM.exe'],
    relExe: 'AppData\\Local\\Programs\\AnythingLLM\\AnythingLLM.exe'
  },
  {
    name: 'Obsidian',
    category: 'Productivity',
    paths: [
      '%LOCALAPPDATA%\\Programs\\obsidian\\Obsidian.exe',
      '%LOCALAPPDATA%\\Obsidian\\Obsidian.exe'
    ]
  },
  {
    name: 'Postman',
    category: 'AI & Dev',
    paths: ['%LOCALAPPDATA%\\Postman\\Postman.exe']
  },
  {
    name: 'Notion',
    category: 'Productivity',
    paths: ['%LOCALAPPDATA%\\Programs\\Notion\\Notion.exe']
  }
];

function expandEnv(str) {
  if (!str) return '';
  return str.replace(/%([^%]+)%/g, (_, key) => process.env[key] || '');
}

function classifyExe(exePath, homeDir = os.homedir()) {
  const lower = (exePath || '').toLowerCase();
  const base = path.basename(lower);
  const homeLower = homeDir.toLowerCase();
  const isUserScoped = Boolean(homeLower) && lower.startsWith(homeLower);
  const supportsFastProfile = CHROMIUM_FAST_PROFILE_EXES.has(base);

  let relExe = '';
  if (isUserScoped) {
    relExe = exePath.slice(homeDir.length).replace(/^\\+/, '');
  }

  return {
    installScope: isUserScoped ? 'user' : 'machine',
    supportsFastProfile,
    relExe,
    processName: base.replace(/\.exe$/i, '')
  };
}

function detectInstalledApps() {
  const found = [];
  const seen = new Set();

  for (const item of KNOWN_APP_CANDIDATES) {
    for (const rawPath of item.paths) {
      const fullPath = expandEnv(rawPath);
      if (!fullPath || !fs.existsSync(fullPath)) continue;

      const key = fullPath.toLowerCase();
      if (seen.has(key)) break;
      seen.add(key);

      const meta = classifyExe(fullPath);
      const installerPath = item.installer ? expandEnv(item.installer) : '';
      found.push({
        name: item.name,
        category: item.category,
        exePath: fullPath,
        installerPath: installerPath && fs.existsSync(installerPath) ? installerPath : '',
        extraArgs: item.extraArgs || '',
        installScope: meta.installScope,
        supportsFastProfile: meta.supportsFastProfile,
        relExe: item.relExe || meta.relExe,
        processName: meta.processName
      });
      break;
    }
  }

  // Scan %LOCALAPPDATA%\Programs\* for additional user-installed desktop apps
  const localPrograms = path.join(process.env.LOCALAPPDATA || '', 'Programs');
  if (fs.existsSync(localPrograms)) {
    try {
      for (const dirEntry of fs.readdirSync(localPrograms, { withFileTypes: true })) {
        if (!dirEntry.isDirectory()) continue;
        const subDir = path.join(localPrograms, dirEntry.name);
        try {
          const exes = fs
            .readdirSync(subDir)
            .filter((f) => /\.exe$/i.test(f) && !/unins|update|crash|helper/i.test(f));
          if (!exes.length) continue;

          const exePath = path.join(subDir, exes[0]);
          const key = exePath.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);

          const meta = classifyExe(exePath);
          found.push({
            name: dirEntry.name,
            category: 'Installed',
            exePath,
            installerPath: '',
            extraArgs: '',
            installScope: meta.installScope,
            supportsFastProfile: meta.supportsFastProfile,
            relExe: meta.relExe,
            processName: meta.processName
          });
        } catch (_) {}
      }
    } catch (_) {}
  }

  return found;
}

module.exports = {
  expandEnv,
  classifyExe,
  detectInstalledApps,
  CHROMIUM_FAST_PROFILE_EXES
};
