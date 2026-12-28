import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, ext));
    else if (ext.some((e) => entry.name.endsWith(e))) out.push(full);
  }
  return out;
}

const jsFiles = [
  ...walk(path.join(ROOT, 'src'), ['.js', '.mjs']),
  ...walk(path.join(ROOT, 'scripts'), ['.js', '.mjs']),
  ...walk(path.join(ROOT, 'tests'), ['.js', '.mjs'])
];

for (const file of jsFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
console.log(`Checked ${jsFiles.length} JavaScript files: OK`);

if (process.platform === 'win32') {
  const psFiles = walk(path.join(ROOT, 'scripts', 'ps'), ['.ps1']);
  for (const file of psFiles) {
    const safe = file.replace(/'/g, "''");
    const cmd = `$t=$null;$e=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${safe}',[ref]$t,[ref]$e);if($e.Count -gt 0){$e|%{$_.Message};exit 1}`;
    execFileSync('powershell.exe', ['-NoProfile', '-Command', cmd], { stdio: 'inherit' });
  }
  console.log(`Checked ${psFiles.length} PowerShell scripts: OK`);
}
