# EnvShield

[![CI](https://img.shields.io/github/actions/workflow/status/envshield/envshield/ci.yml?branch=main&label=CI)](./.github/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0d9488.svg)](./LICENSE)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Local--First-16a34a.svg)](#privacy-architecture)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6.svg)](https://www.typescriptlang.org/)

**EnvShield** is a 100% local-first, privacy-focused `.env` security auditor, side-by-side environment diff tool, and typed config schema generator. Everything executes in your browser with **zero network requests**—your secrets never leave your machine.

---

## Why EnvShield?

Engineers routinely need to audit production environment files, diff staging vs. production configurations, and generate typed validation schemas—without pasting sensitive credentials into third-party servers. EnvShield runs completely client-side with zero telemetry, zero external font/CDN requests, and zero backend calls.

## Features

### 1. Secret Leak & Misconfiguration Scanner
- **Accurate `.env` parser** supporting `#` comments, inline comments, `export` prefixes, single/double/backtick quotes, escaped characters, multiline values (e.g. PEM keys), and duplicate key detection.
- **Regex + Shannon entropy detection** catching AWS access keys, OpenAI/Anthropic/Stripe/GitHub/Slack/Google/SendGrid keys, JWTs, private keys, credentialed database URLs, weak/default passwords, and unknown high-entropy tokens.
- **Actionable diagnostics** grouped by severity (`Critical`, `Warning`, `Info`) with exact line numbers, entropy scores, and concrete remediation steps.
- **One-click Safe `.env.example` generator** that strips sensitive values while preserving comments, structure, blank lines, and safe non-secret defaults.

### 2. Visual Environment Diff Tool
- **Side-by-side comparison** of two `.env` files (e.g. `.env.local` vs. `.env.production`).
- Highlights **missing keys**, **extra keys**, **type mismatches** (e.g. `number` vs. `string`), **changed values**, and **identical keys**.
- **Mask Values toggle** for safe screen sharing and pair debugging.

### 3. Typed Config Schema Generator
- Infers `port`, `url`, `email`, `boolean`, `number`, `enum`, and `string` types automatically.
- Generates copyable, downloadable code across three formats:
  - **TypeScript + Zod** (`envSchema.parse(process.env)` with safe coercion)
  - **Python + Pydantic** (`BaseSettings` with `pydantic_settings`)
  - **JSON Schema** (Draft 2020-12)

---

## Architecture

```text
src/
├── core/
│   ├── types.ts        # Shared AST, Finding, Diff, and Schema types
│   ├── parser.ts       # Lossless .env parser & safe .env.example generator
│   ├── scanner.ts      # Regex secret detector, Shannon entropy & misconfig rules
│   ├── diff.ts         # Environment diff engine with type mismatch detection
│   ├── generators.ts   # Type inference + Zod, Pydantic & JSON Schema emitters
│   ├── presets.ts      # Synthetic, safe sample .env presets for instant testing
│   └── core.test.ts    # Vitest unit tests covering all core modules
├── components/
│   ├── Header.tsx          # Clean 3-zone top bar with tool tabs & theme toggle
│   ├── CodeEditor.tsx      # Monospace editor with line numbers & drag-and-drop
│   ├── ScannerView.tsx     # Audit dashboard, severity filters & finding cards
│   ├── DiffView.tsx        # Side-by-side diff editor & comparison matrix
│   ├── SchemaView.tsx      # Inferred type table & tabbed schema code viewer
│   ├── ExampleModal.tsx    # Safe .env.example preview, copy & download modal
│   └── ShortcutsModal.tsx  # Keyboard shortcuts reference dialog
├── App.tsx
├── main.tsx
└── index.css
```

## Privacy Architecture

- **Zero backend API calls**: Parsing, scanning, diffing, and code generation run synchronously inside the browser tab.
- **Zero third-party requests**: Even fonts use local/system font stacks so DevTools shows zero outbound network requests.
- **No persistence of pasted secrets**: Sensitive `.env` inputs live strictly in React component memory and vanish when the tab closes.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run unit tests (Vitest)
npm test

# Typecheck
npm run typecheck

# Build for production
npm run build
```

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Alt + 1` | Switch to Scanner |
| `Alt + 2` | Switch to Diff |
| `Alt + 3` | Switch to Schema |
| `Alt + M` | Toggle Mask Values |
| `Alt + E` | Open Safe `.env.example` modal |
| `Alt + T` | Toggle Dark / Light theme |
| `?` | Open Keyboard Shortcuts modal |
| `Esc` | Close active modal |

## Roadmap

- [ ] CLI companion package (`npx envshield audit .env`) for pre-commit hooks and CI pipelines
- [ ] Custom user-defined regex rules imported from local JSON
- [ ] GitHub Actions & `.gitignore` check templates
- [ ] Go (`caarlos0/env`) and Rust (`envy`) schema generators
- [ ] Export audit report as SARIF / JSON

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

## License

MIT © EnvShield Contributors
