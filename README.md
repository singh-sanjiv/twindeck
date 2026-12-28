# TwinDeck

**Universal Multi-Account Desktop Workspace Manager for Windows 10/11.**

Run multiple isolated accounts of **any** Windows desktop app side-by-side on the same screen — **Antigravity, VS Code, Cursor, Chrome, Brave, Edge, Discord, Telegram, Slack**, or any custom `.exe` — with **zero VMware, zero Sandboxie, and zero binary patching**.

[![CI](https://github.com/singh-sanjiv/twindeck/actions/workflows/ci.yml/badge.svg)](https://github.com/singh-sanjiv/twindeck/actions/workflows/ci.yml)
[![Release](https://github.com/singh-sanjiv/twindeck/actions/workflows/release.yml/badge.svg)](https://github.com/singh-sanjiv/twindeck/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## Why TwinDeck?

Most desktop apps store OAuth tokens in **Windows Credential Manager** or lock a single session inside `%USERPROFILE%`. Simply duplicating an `.exe` or passing `--user-data-dir` fails for apps whose background services share the same OS user token.

TwinDeck solves this cleanly using **two native Windows isolation engines**:

| Engine | How It Works | Admin UAC? | Best For |
| :--- | :--- | :--- | :--- |
| **OS-Isolated Space** | Creates a dedicated non-admin **Windows Standard Local User** (`%USERPROFILE%`, Registry, & Credential Manager 100% isolated) and launches apps onto your main desktop using **Windows DPAPI** encrypted credentials. | One-time on Space creation | **Any Windows app** (Antigravity, Discord, Slack, Telegram, etc.) |
| **Fast Profile Space** | Allocates an isolated `--user-data-dir` profile folder under `%LOCALAPPDATA%\TwinDeck\profiles\`. | **None (Instant)** | Chromium browsers & IDEs (Chrome, Brave, Edge, Opera GX, VS Code, Cursor) |

---

## Key Features

- **1-Click Multi-Account Launchpad** — Launch multiple accounts side-by-side on the exact same desktop with live running-process indicators.
- **Auto-Discovery of Installed Apps** — Scans installed Windows apps with native extracted `.exe` icons and classifies `Program Files` vs per-user apps automatically.
- **1-Click Desktop Shortcuts** — Pin any isolated app instance to your Desktop with its real native icon.
- **Shared Workspace Folders** — Grant clean cross-Space read/write access to project directories (so multiple isolated IDEs/agents can edit code without permission errors).
- **100% Update-Safe for Hosted Apps** — Never modifies, cracks, or patches target app binaries; every installed app keeps its official signature and auto-updater.
- **Built-in Auto-Updates** — Powered by `electron-updater` and GitHub Releases (`Check for Updates`, download progress bar, and 1-click `Restart & Install`).
- **Zero Telemetry** — All credentials stay encrypted locally via Windows DPAPI and never leave your machine.

---

## Architecture

```text
TwinDeck/
├── src/
│   ├── main/
│   │   ├── index.js              # Electron lifecycle, single-instance lock, BrowserWindow
│   │   ├── ipc.js                # Context-isolated IPC handlers
│   │   ├── updater.js            # GitHub Releases auto-updater (electron-updater)
│   │   └── services/
│   │       ├── paths.js          # AppData, Desktop (incl. OneDrive), & extraResources paths
│   │       ├── store.js          # Atomic JSON state store
│   │       ├── discovery.js      # Installed Windows app scanner & scope classifier
│   │       ├── isolation.js      # OS-Isolated & Fast Profile launcher/shortcut engine
│   │       └── processes.js      # Lightweight live process monitor
│   ├── preload/index.js          # Strict contextBridge API
│   └── renderer/                 # Frameless dark graphite desktop UI
├── scripts/
│   ├── generate-icons.mjs        # Zero-dependency PNG + multi-res Windows .ico generator
│   ├── check-syntax.mjs          # JS + PowerShell AST validator
│   └── ps/                       # Native Windows PowerShell helpers (bundled outside ASAR)
├── tests/                        # Node built-in unit test suite
└── .github/workflows/            # Automated Windows CI + GitHub Releases publisher
```

---

## Quick Start (Development)

**Requirements:** Windows 10 or 11 (x64), Node.js 20+

```bash
git clone https://github.com/singh-sanjiv/twindeck.git
cd twindeck
npm install
npm run generate:icons
npm start
```

### Build Windows Installer & Portable `.exe`

```bash
npm run check       # Validate all JS and PowerShell scripts
npm test            # Run unit test suite
npm run build:win   # Outputs NSIS installer + Portable .exe in dist/
```

### Publishing an Auto-Updating Release

Push a semantic version tag (matching `package.json`):

```bash
git tag v1.0.0
git push origin v1.0.0
```

GitHub Actions (`.github/workflows/release.yml`) automatically builds the Windows NSIS installer, Portable `.exe`, and `latest.yml` metadata and attaches them to a GitHub Release. Installed TwinDeck clients detect and install the update automatically.

---

## Security Model

- OS-Isolated Spaces are always created as **Standard (non-Administrator)** Windows accounts.
- Local Space credentials are encrypted with **Windows DPAPI** (`Export-Clixml`), tied strictly to your logged-in Windows user account on that machine.
- Electron renderer runs with `contextIsolation: true` and `nodeIntegration: false`.
- No cloud sync, no analytics, and no external network requests except optional GitHub Releases update checks.

---

## Contributing

Contributions, bug reports, and feature ideas are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Released under the [MIT License](LICENSE).
