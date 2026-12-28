# Changelog

All notable changes to **TwinDeck** will be documented in this file.

## [1.0.0] - 2026-12-28

### Added
- **OS-Isolated Spaces**: Create non-admin Windows Standard local users with DPAPI-encrypted 1-click launching on the main desktop.
- **Fast Profile Spaces**: Zero-UAC `--user-data-dir` profile isolation for Chromium browsers and Electron IDEs.
- **Installed Apps Auto-Scanner**: Automatically detects installed Windows apps with native `.exe` icons and classifies machine vs per-user scope.
- **Desktop Shortcut Pinning**: Pin any isolated instance to Desktop (including OneDrive-backed Desktops).
- **Shared Folders Manager**: Grant cross-Space read/write permissions to chosen project folders.
- **GitHub Releases Auto-Updater**: Built-in `electron-updater` integration with in-app update banner, download progress, and restart-to-install.
- **CI/CD & Packaging**: Automated Windows CI checks, unit tests, and tag-based NSIS + Portable `.exe` GitHub Release workflow.
