# Repository Guidelines

## Project Structure & Modules

StudyMate is a pnpm workspace orchestrated by Turborepo. The Next.js app is in `apps/web`; the job runner is in `apps/worker`. Shared TypeScript packages are under `packages/` (`core`, `ai`, `ingest`, `tokens`, `ui`, and `config`). Unit tests are in `tests/`, browser tests in `e2e/`, migrations and seeds in `database/`, and implementation notes in `docs/`. Keep app-specific changes in the relevant app and reusable logic in a package. `apps/web/AGENTS.md` adds rules for Next.js work.

## Development & Verification

Use Node.js 22.14+ and pnpm 10.11.0. Run `pnpm install` to install dependencies and `pnpm dev` to start the web app and worker. Useful checks:

- `pnpm lint` — ESLint across apps, packages, tests, and scripts.
- `pnpm typecheck` — workspace TypeScript checks through Turborepo.
- `pnpm test` — Vitest unit tests in `tests/`.
- `pnpm test:offline` — dependency-light Node checks for offline flows.
- `pnpm test:e2e` — Playwright desktop and mobile workflows (install Chromium first with `pnpm exec playwright install chromium`).
- `pnpm build` — production workspace build; `pnpm check` runs the main lint, type, unit, contrast, AI evaluation, and build checks.

## Code Style & Naming

Use TypeScript/ES modules and follow surrounding formatting (typically two-space indentation). Prefer descriptive kebab-case filenames, PascalCase React components, and camelCase functions and variables. Keep interface copy in `apps/web/messages/`. ESLint is configured in `eslint.config.mjs`; run `pnpm lint` before submitting.

## Testing

Add focused Vitest coverage under `tests/` with `*.test.ts` names. Browser tests belong in `e2e/` and use Playwright; include accessibility checks where relevant. Run relevant tests while iterating, then `pnpm check` when supported. Document unavailable checks rather than implying they passed.

## Commits & Pull Requests

Use short Conventional Commit subjects such as `feat: initialize studymate`, `fix: validate uploaded files`, or `docs: update setup guide`. No Git history or remote metadata is available, so these are suggested conventions. PRs should explain the change, list verification results, link related issues, and include screenshots for UI changes. Call out configuration or migration changes.

## Configuration & Sensitive Data

Use `.env.example` as the template for local configuration. Keep credentials and real user data out of commits; document required variables and service setup in the relevant `docs/` guide.
