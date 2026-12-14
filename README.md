# StudyMate AI

A calm study platform, built one complete phase at a time. This repository now contains the **Phases 1–3: foundation, accounts, onboarding, and material ingestion source**. It is not a release-verified production AI service.

## Start in three commands

Install Node.js 22.14 or newer first. Open a terminal in the directory containing `studymate`, then run:

```sh
cd studymate
npx --yes pnpm@10.11.0 install
npx --yes pnpm@10.11.0 dev
```

Open **http://localhost:3000/en**. The first install needs access to the npm registry. No credentials are needed for the public lesson, onboarding, or material demos. Real accounts require the setup in [Phase 2](docs/phase-2.md). Stop the server with Ctrl+C.

The lesson preview is at **http://localhost:3000/en/demo**. It is an authored five-step photosynthesis lesson. Try Play, Next, the understanding checks, and Reading comfort. Browser voice is optional and depends on installed voices. Public demos do not upload files or create accounts; configured authenticated routes support real sign-up and material ingestion.

## Phase 3 additions

Open `/en/demo/materials` for a local pasted-text/topic structure preview. Configured students now reach `/en/home` after onboarding. All five tools share `/en/materials/new`, and `/en/materials/{id}` shows real persisted processing state and source review. Private signed uploads, PostgreSQL jobs, a supervised worker, ClamAV scanning, PDF/OCR/DOCX/PPTX/text parsers, and SSRF-protected web extraction are implemented. Read [Phase 3 setup and limitations](docs/phase-3.md) and [ingestion details](docs/ingestion.md) before enabling live inputs.

`pnpm dev` also starts the configured worker. It exits with a setup message when credentials are absent. Native ingestion needs a separate worker environment and scanner; these services are not provisioned by the public demo.

## Phase 2 additions

Open `/en/demo/onboarding` to try the five-step wizard without credentials. Real `/en/account`, `/en/onboarding`, `/en/home`, and `/en/settings` routes use Supabase. Email verification, Google OAuth, password recovery, guardian consent, profile editing/export/deletion, and appearance sync are implemented. Follow [the Phase 2 setup and limitations](docs/phase-2.md) before enabling real accounts. Draft legal pages are `/en/privacy` and `/en/terms`.

## Foundation features

- pnpm/Turborepo workspace with a Next.js App Router website and shared packages.
- Responsive marketing page, five tool previews, language chips, illustrative quotes, planned pricing, and native FAQ accordions.
- Interactive sample lesson with manual steps, play/pause, sentence explanations, source term highlights, and optional browser TTS.
- Light, Dark, AMOLED, Paper, Night Reading, High Contrast, System, and Auto Schedule modes.
- A pre-paint head script, validated browser storage, cross-tab preference updates, live system/schedule updates, and blocked-storage recovery.
- Text size from 14–28px, reading fonts, line spacing, letter spacing, and reduced-motion settings.
- Twelve locale routes; Urdu uses RTL. **Translation scaffolding is incomplete**: English is complete, Hindi is partial, and other catalogues provide initial navigation/hero translations with English fallback.
- Unit, contrast, browser workflow, and axe configurations, plus dependency-free core checks.

## Commands

If pnpm is not installed globally, replace `pnpm` below with `npx --yes pnpm@10.11.0`.

```sh
pnpm check                       # lint, typecheck, Vitest, contrast, production build
pnpm exec playwright install chromium
pnpm test:e2e                    # production-server workflows and axe
pnpm build
pnpm start                       # serve the production build
pnpm source                      # regenerate the full file-by-file source document
```

Core checks can also run without installing any dependencies:

```sh
node --experimental-strip-types tests/offline.test.mjs
node --experimental-strip-types scripts/check-contrast.ts
```

The E2E suite covers the fixed lesson, all eight modes, persistence before React loads, keyboard dialog controls, Urdu routing, and responsive overflow. It does **not** prove screen-reader usability, actual 200% browser zoom, or Lighthouse performance. Those need browser/manual audits.

## Repository map

```text
apps/web/          Website, account APIs, dashboard, material input and source review
apps/worker/       Durable-job poller, supervised parser process, storage cleanup
packages/ingest/   PDF, OCR, document, web extraction, scanning, safe URL fetcher
database/          SQL migrations, seed, and transactional RLS checks
packages/core/     Validated preferences and pre-paint theme initialization
packages/tokens/   Six palettes used by eight appearance modes
packages/ui/       Locally owned shadcn-style Button/Slot primitive
packages/config/   Shared strict TypeScript configuration
scripts/          Contrast checks, token generation, complete source document
tests/            Vitest and dependency-free Node core tests
e2e/              Playwright and axe workflows
docs/             Design system, phase report, full source
.github/          CI configuration
```

Only packages used in this phase are created. AI and native app directories will arrive with their implementations.

## Design and privacy decisions

No remote images, analytics, cloud fonts, or AI calls are used. Configured account forms may load Turnstile; server-side auth and email use their configured providers. Latin fonts ship through Fontsource packages. Indic scripts use device font fallbacks until script-specific subsets are added. Interface text lives in message catalogues; the brand and numeric labels are exceptions. Locale routes set the document language and direction on the server.

Appearance preferences use `studymate.preferences.v1` in localStorage. next-intl may store a locale cookie. The public demo collects no profile. Configured authenticated routes store the profile fields and consent data described in the Phase 2 report. The browser/OS determines how its speech service processes narration; keep voice off if you prefer text only. Production hosting can independently produce access logs.

CSS transitions cover small interactions; Framer Motion is deferred until an interaction needs it. This keeps the foundation smaller. Shared UI is web-specific; future Expo screens will share tokens and core logic rather than DOM components.

The initial CSP permits inline scripts/styles because Next.js hydration, the theme bootstrap, and preference styling require them. This is a documented foundation compromise. A nonce-based policy and request-specific rendering strategy must be evaluated before untrusted content is introduced. Generated content renderers and code execution are not present here.

## Verification status

The authoring environment could not resolve `registry.npmjs.org`; pnpm and the Next.js dependencies were unavailable. Twenty-two local Node tests and 162 contrast combinations passed. Shared schema/text code also passed strict semantic typechecking. Full-app checks remain pending. Syntax checks used a TypeScript compiler recovered from an existing local cache.

**The Next.js build, full semantic typecheck, lint, Vitest, Playwright, axe, and Lighthouse were not run here.** Their configurations and commands are supplied. Do not treat the website as release-verified until those pass on a networked machine.

A lockfile was intentionally **not fabricated**. The first real install generates `pnpm-lock.yaml`; commit it and change CI installation to `pnpm install --frozen-lockfile` before release. Direct dependencies are pinned, but transitive dependency reproducibility needs that generated lockfile. Review `pnpm audit` after installing.

## Next phase

Phase 4 adds the AI teacher engine. Phase 3 material code is delivered; full builds, parser integrations, live service checks, and browser verification remain pending. Work pauses at the end of each phase until requested.

See [the phase report](docs/phase-1.md), [design system](docs/design-system.md), and [complete authored source](docs/source-code.md).
