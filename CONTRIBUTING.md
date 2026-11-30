# Contributing to techniwhen

Thank you for your interest in contributing to **techniwhen**!

## Development Setup (Web PWA)

1. Ensure **Node.js 22 LTS** (or `>= 20`) and **npm** are installed.
2. Install dependencies:
   ```bash
   cd web
   npm ci
   ```
3. Run the test suite and production build:
   ```bash
   npm test
   npm run build
   ```
4. Start the local dev server or Worker preview:
   ```bash
   npm run dev          # Vite frontend dev server
   npm run dev:worker   # Local Cloudflare Worker + static assets
   ```

## Guidelines

- **Tests**: Add or update Vitest unit tests in `web/tests/` for any parsing, filtering, compression, or Worker logic changes.
- **Type Safety**: Ensure `npm run build` (`tsc --noEmit && vite build`) passes with zero errors.
- **Privacy**: Never commit real personal names, student/teacher identifiers, API tokens, or local environment files (`.env.local`, `.dev.vars`). Use fictional placeholders in tests and docs.
- **Pull Requests**: Keep PRs focused, reference any related issue, and include test output in your PR description.

## Disclaimer

This is an unofficial, open-source student project and is not affiliated with or endorsed by the school.
