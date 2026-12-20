# Contributing to EnvShield

Thank you for your interest in contributing to **EnvShield**! We aim to keep this tool fast, trustworthy, strictly local-first, and easy to maintain.

## Guiding Principles

1. **Zero network requests**: Never add analytics, telemetry, remote font CDNs, or backend API calls to the core app.
2. **No real secrets in tests or presets**: Assemble synthetic test patterns programmatically (e.g. `['sk', 'live', 'Demo...'].join('_')`) so secret-scanning bots never flag repository fixtures.
3. **Pure core modules**: Keep parsing, scanning, diffing, and code generation inside `src/core/` with zero DOM or React dependencies.
4. **Full test coverage for core logic**: Every new detection rule, parser fix, or schema generator must include Vitest unit tests in `src/core/core.test.ts`.

## Local Development

```bash
git clone https://github.com/envshield/envshield.git
cd envshield
npm install
npm run dev
```

## Verification Before Opening a PR

Run the full check suite locally:

```bash
npm run typecheck
npm test
npm run build
```

## Adding a New Secret Detection Rule

1. Add a rule definition in `src/core/scanner.ts` under `SECRET_RULES` with:
   - `id` (kebab-case unique identifier)
   - `title` (concise human-readable label)
   - `severity` (`'critical' | 'warning' | 'info'`)
   - `regex` (anchored/word-bounded pattern to minimize false positives)
   - `description`, `suggestion`, and `placeholder`
2. Add both a **positive test** and a **false-positive guard test** in `src/core/core.test.ts`.
3. Confirm safe redaction works cleanly in `generateEnvExample`.

## Reporting Security Issues

If you discover a security vulnerability, please do not open a public issue with sensitive details. Instead, reach out privately via repository security advisories.
