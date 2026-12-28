const { execFile } = require('child_process');

function getRunningProcesses() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve({});
    execFile(
      'tasklist.exe',
      ['/FO', 'CSV', '/NH'],
      { windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout) => {
        if (err || !stdout) return resolve({});
        const counts = {};
        for (const line of stdout.split(/\r?\n/)) {
          const m = line.match(/^"([^"]+)"/);
          if (!m) continue;
          const proc = m[1].replace(/\.exe$/i, '').toLowerCase();
          counts[proc] = (counts[proc] || 0) + 1;
        }
        resolve(counts);
      }
    );
  });
}

module.exports = { getRunningProcesses };
