# Phase 3 — Home and material input

This is the Phase 3 handoff record. It describes the state and verification available when material ingestion was delivered; Phase 4 teaching and Phase 5 study tools have since been added. See [Phase 5 notes](phase-5.md) for the current study-tool implementation.

## Delivered source

- Home with a desktop sidebar, responsive tool cards, a configured daily goal, paginated recent material, and honest empty states. Streaks, XP, weak areas, and revision totals are not fabricated.
- One input component shared by Learn, Exam Prep, Notes, Homework, and Test. Input choices include topic, text, public HTTPS URL, PDF, image/camera picker, and TXT/MD/DOCX/PPTX.
- Session depth/level/language/objective overrides, PDF page range, image half-crop/rotation presets, and optional browser speech-to-topic transcription.
- Owner-only API endpoints with validation, bounded HTTP reads, independent user/IP limits, request IDs, idempotent reservations, quotas, signed uploads, commit recovery, polling, review, confirmation, cancellation, deletion, and signed source downloads.
- Atomic PostgreSQL job queue and a separate supervised Node worker. Files are quarantined, scanned, type-checked, parsed/OCR'd, normalized, structured, and chunked. Source pages and slide numbers are retained.
- SQL migration and transactional tests for consent gating, isolation, idempotency, queue secrecy, and stale-lease cancellation.
- Local-only material demo, browser workflows, schema/text tests, API reference, worker Dockerfile, and scanner configuration example.

## Run

The public material demo needs no accounts or cloud keys after dependency installation:

```sh
cd studymate
npx --yes pnpm@10.11.0 install
npx --yes pnpm@10.11.0 dev
```

Open `http://localhost:3000/en/demo/materials` and choose Pasted text. The local demo produces real headings/text/word counts from your input, in memory. It does not simulate server uploads, stage changes, or AI responses.

To enable live ingestion:

1. Complete the Phase 2 Supabase/Auth setup and migrate `0001_accounts.sql` if not already applied.
2. Run `database/migrations/0002_materials.sql` in the Supabase SQL editor. It creates the private bucket, account-owned material tables, durable jobs, cleanup outbox, policies, and functions. Review any pre-existing bucket policies; the migration does not silently remove an operator's policies.
3. Keep web configuration in `apps/web/.env.local`. The server service-role key is required for signed uploads and source downloads. The anon key is public by design and is supplied with the signed upload request; the service-role key is never returned.
4. Create root `.env.worker` containing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CLAMAV_HOST, CLAMAV_PORT, and optional OCR_LANG_PATH. Root `.env*` is ignored and excluded from the source document and Docker context.
5. Run a private ClamAV daemon with fresh signatures and an INSTREAM limit above 100 MB. `infra/clamd.conf` is an example for an installed local daemon. Keep its TCP port off the public internet. The scanner is mandatory for files; missing/unreachable scanners produce an error without parsing.
6. `pnpm dev` starts the web app and configured worker through Turborepo. With no worker credentials, the worker prints a configuration message and exits while the website remains available. To run only the web: `pnpm --filter @studymate/web dev`. To run only the configured worker: `pnpm --filter @studymate/worker start`.
7. Sign in with a consent-approved, completed profile. `/en/home` is now the destination after onboarding. Pick a tool, add material, and watch its status. `/en/welcome` redirects to Home for compatibility.

For a container worker, build from the repository root with `docker build -f apps/worker/Dockerfile -t studymate-worker .`, then run with your own `--env-file .env.worker`. A container's 127.0.0.1 is the container itself; configure a private scanner hostname reachable from that container. No Docker build or deployment was performed here.

## Expected interface

Home has a warm workspace with a short greeting, daily-goal label, a purple introductory card, five tool cards, and a recent-material list. Phones use the existing bottom navigation; Home now points to the student dashboard. The profile icon remains reachable from the header.

The material screen uses six clear method buttons, one primary submit action, optional lesson controls, and a short privacy/help column. The upload percentage reports actual transfer bytes. A separate status page shows persisted stages; ready sources expose editable titles/section names and a collapsed extracted-text review. A clear note explains that teaching starts in Phase 4. No screenshots are claimed: browser execution was unavailable here.

## Verification

Executed locally:

- 22 Node tests across foundation, account contracts, and material/text processing.
- 162 permitted contrast combinations.
- Syntax checks on 77 authored TypeScript/TSX files.
- Strict semantic typechecking of shared account/material schemas and text utilities.

Not executed: full Next.js build/typecheck/lint, Vitest, Playwright/axe, database migration/RLS tests, ClamAV protocol integration, PDF/native rendering, OCR, DOCX/PPTX parsing, real storage uploads, browser speech, signed downloads, or live URL/SSRF cases. npm registry DNS remains unavailable. Only cached Zod and TypeScript were usable for local checks. There is still no fabricated pnpm lockfile; generate and commit it after a real install, then enable frozen CI installation.

Run `pnpm check`, `pnpm exec playwright install chromium`, and `pnpm test:e2e` on a networked machine. Run both database RLS scripts against a disposable local Supabase instance. The live browser test requires E2E_ACCOUNT_EMAIL/E2E_ACCOUNT_PASSWORD for a disposable verified account and a running worker. It deletes its test material.

## Required live checks before enabling uploads

- Use two accounts to confirm no cross-account rows or file capabilities are accessible.
- Try an ordinary PDF, a scanned page, a rotated photo, a DOCX, and a PPTX; review source fidelity.
- Test EICAR only in an isolated scanner test environment; confirm the file is never parsed or downloadable.
- Interrupt an upload after storage accepts it, retry, and verify one material/job is created.
- Cancel during parsing; stop a child process; verify stale leases cannot publish and crashes are reclaimed.
- Revoke guardian permission while processing and confirm future access/publication is blocked.
- Delete a source/account and verify immediate row isolation plus eventual object cleanup, including a late signed upload.
- Test private/link-local IPv4/IPv6, DNS rebinding, redirect-to-private, oversized responses, slow sites, and blocked/login pages.
- Exercise keyboard navigation, screen-reader announcements, 200% zoom, 28px font, Urdu RTL, mobile landscape, and all themes.

## Limits and cost implications

This phase uses PostgreSQL jobs to avoid another queue service. It adds object storage, database requests for polling/leases, and a worker plus ClamAV resource footprint. Native OCR/scanning are CPU/memory costs even without an AI API bill. Model downloads need bandwidth initially; no paid OCR or AI calls are configured. Size and reservation quotas are initial abuse controls, not proof of a particular monthly operating cost.

See `ingestion.md` for current caps and security boundaries. Important exclusions: automatic YouTube transcripts, EPUB/spreadsheets, multi-image batches, arbitrary freeform cropping, specialist handwriting/math OCR, PDF password entry, embeddings/concepts, background ready notifications, and live AI teaching. Other locales still inherit English for untranslated messages. The 20-page/30-second goal and Lighthouse targets are unmeasured.

## Original next-phase plan at the Phase 3 handoff

Phase 4 implements the model adapters, versioned prompts, lesson planner, source-grounded word/concept teaching, visual renderer, synchronized voice, contextual doubts, and saved lesson progress. Work stops before Phase 4 until requested.
