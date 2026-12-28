# Contributing to TwinDeck

Thanks for your interest in contributing to **TwinDeck**!

## Development Setup

1. Fork the repository and clone your fork on Windows 10/11.
2. Install dependencies:
   ```bash
   npm install
   npm run generate:icons
   ```
3. Run TwinDeck locally:
   ```bash
   npm start
   ```

## Quality Checks Before Opening a PR

Always run both checks locally before pushing:

```bash
npm run check
npm test
```

## Guidelines

- Keep `src/main/services/` modules focused and unit-testable without Electron UI coupling.
- Never bypass Windows security boundaries, UAC prompts, or modify/patch third-party app binaries.
- Keep all PowerShell helper scripts in `scripts/ps/` compatible with **Windows PowerShell 5.1**.
- Follow the existing code style defined in `.editorconfig`.
