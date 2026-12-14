# Phase 2 — Accounts and onboarding

## Built

- Supabase email/password authentication, verification callback, Google OAuth with PKCE, sign-out, session refresh, password recovery, and password update.
- Server-owned HttpOnly, SameSite=Lax cookies; Secure cookies in production. There is no browser Supabase client or password localStorage.
- Age declaration after email verification. All students under 18 are consent-pending until guardian approval. Profile reads/writes are blocked in the server and database while pending.
- Guardian email requests through Resend, random 256-bit tokens stored as SHA-256 hashes, 24-hour approval expiry, one-time approval, and revocation. Approval URLs put tokens in a fragment, removed from the address bar when the page opens. The original mailbox link can revoke an approval later.
- Five-step, resumable onboarding: name/nickname, optional gender/avatar; conditional education/course/exam fields; subjects and per-subject ratings; interface/teaching language and mixed mode; optional referral source; study goals, style, time, personality, speed, opt-in reminders, and accessibility preferences.
- Shared Zod validation and React Hook Form state. Optional steps can be skipped. The name remains required. Settings reopen the same wizard to edit all details.
- A shared teacher-profile adapter and visible English/Hindi examples demonstrate profile-driven teaching. Live AI personalisation remains Phase 4.
- Settings: profile export, recent-sign-in-protected account deletion, sign-out, and account appearance synchronization on authenticated profile pages.
- SQL migration, owner-based RLS policies, restricted grants, narrow write functions, audit events, a runnable seed for an existing local test identity, and an isolated transactional RLS test.
- Draft Privacy and Terms pages, environment documentation, new browser tests, and account schema tests.

## Try the interface

The existing three-command setup in README still applies. Without any provider credentials, open `/en/demo/onboarding`. Use fictional details; this route keeps its form in memory and does not create an account. It demonstrates every wizard step and the teacher preview.

`/en/account` shows a configuration notice when Supabase is absent. It never silently substitutes a fake login.

The account page is a centered form on a warm background. The wizard uses a numbered left rail on desktop and a compact progress bar on phones. Conditional education fields appear when the education level changes. Settings uses cards for profile, reading comfort, export, sign-out, and deletion. These are textual expectations; browser screenshots have not been captured.

## Configure real accounts

1. Create a Supabase project. Run `database/migrations/0001_accounts.sql` using its SQL editor **before registering users**. Existing Auth users need a reviewed backfill of users/profiles/preferences/referral rows; the migration does not invent age or consent for them.
2. Copy `.env.example` to `apps/web/.env.local`. Set APP_ORIGIN, SUPABASE_URL, and SUPABASE_ANON_KEY. Keep the service-role key server-only; it is needed for guardian requests and account deletion.
3. In Supabase Auth, enable email confirmation. Set Site URL to APP_ORIGIN. Add the exact `/api/auth/callback` redirects used by your environment, including locale/recovery query variants where your provider configuration requires them. Use PKCE code redirects, or customize the verification template to send `token_hash` to the callback. Do not disable confirmation to make the UI appear to work.
4. Enable Google in Supabase and configure its OAuth credentials. Google's provider callback is the Supabase callback URL; the application callback remains `/api/auth/callback`.
5. Configure SMTP for verification/recovery mail. Supabase handles those emails; Resend in the app handles guardian consent mail. Set RESEND_API_KEY and MAIL_FROM using a verified sending domain for the latter.
6. For production, set Upstash REST credentials and enable CAPTCHA in Supabase Auth. Put the public Turnstile site key in TURNSTILE_SITE_KEY and the corresponding secret in Supabase Auth settings. The UI supplies the token to Supabase. Password auth fails closed when the production site key or distributed limiter is absent.
7. Set TRUST_PROXY=true only behind a deployment that replaces forwarded IP headers. Otherwise the local fallback groups anonymous requests together; it is not suitable for a public deployment.
8. Review draft legal pages, age/guardian assurance, data residency, provider contracts, email delivery, retention, and backups before launch. No production deployment or real email was performed while building this phase.

The SQL migration is authoritative for this phase; no unused ORM is introduced. Future relational feature repositories can add Drizzle against this schema. Only account-related tables are delivered here; material, lesson, test, and payment tables belong to their implementation phases.

## Security boundaries and limitations

The app checks the canonical request Origin and JSON content type on mutations, caps request bodies while streaming, validates inputs, checks `getUser()` rather than trusting a session payload, and uses an independent user/IP rate-limit key for authenticated mutations. Supabase's own Auth protections also need to remain enabled: a client can otherwise call the public Auth endpoint directly.

Role, plan, age, and approval fields have no direct authenticated update grant. Age declaration is one-time. Only the service role can approve/revoke guardian grants. The guardian link proves access to the emailed token and records adult/relationship attestations; it is **not verified identity, age, or legal guardianship**. Jurisdiction-specific assurance must be reviewed before serving children. Pending accounts retain the minimal email identity and declared age needed for this workflow, which itself requires legal/privacy review.

No private chats, material uploads, or live AI exist yet. Appearance sync mounts on onboarding, welcome, and settings pages. Other pages retain local settings until they enter an authenticated page. Database-backed cross-device profile changes are visible on reload; this is not live collaborative editing.

Revocation blocks profile access but retains the account and consent evidence. Account deletion hard-deletes Auth and cascades the profile/preferences/referral/guardian records; audit rows retain only the event with a null user reference. Backup retention must be configured separately. The deleted_at column supports later retention workflows; it is not used to pretend a hard-deleted account is recoverable.

The draft terms/privacy text has no invented company address or contact. Phone OTP, institution autocomplete, reviewed translations, and stronger guardian assurance remain follow-ups. Notification opt-in is stored; delivery is not implemented.

## Run and test

```sh
pnpm check
pnpm exec playwright install chromium
pnpm test:e2e
```

Dependency-light checks (Node 22.14+, with the declared Zod dependency installed):

```sh
node --experimental-strip-types tests/offline.test.mjs
node --experimental-strip-types tests/accounts-offline.test.mjs
```

For the database, run `database/test-rls.sql` against a **local disposable** Supabase database as postgres. It creates two test identities inside a transaction, checks isolation, pending-consent access, name saving, privilege denial, and immutable age, then rolls back. Run `database/seed.sql` after creating `demo@studymate.local` in local Auth to populate a fictional completed profile without putting a password in the seed.

The browser suite includes the credential-free wizard and an optional authenticated test. For the latter, supply E2E_ACCOUNT_EMAIL and E2E_ACCOUNT_PASSWORD for a disposable verified user with completed onboarding. Keep CAPTCHA disabled only in that isolated test project; exercise CAPTCHA manually in staging.

Executed here: six new account validation/contract tests; the eight existing preference/contrast checks; syntax checks on authored TypeScript/TSX; strict semantic typechecking of the shared account schema. The exact Zod version and a TypeScript compiler were recovered from existing local npm cache.

Not executed here: Next.js build, full application typecheck/lint, Vitest, Playwright/axe, SQL migration/RLS tests, real Supabase auth, OAuth, email delivery, or deletion. npm DNS still fails and no database service is connected. No real lockfile can be generated until dependency installation succeeds.

## Migration and release procedure

Apply migrations to a disposable project first, run the RLS script, then test email verification, recovery, guardian approval/expiry/replay/revocation, and deletion. Back up staging before applying to an existing project. Account tables depend on Auth UUIDs with cascades; never drop them as a routine rollback. Fix forward with a new reviewed migration after deployment. Restore from a tested backup only when necessary.

## Next

Phase 3 adds the Home dashboard, five tool entry points, universal material input, private uploads, parsers, background jobs, and real processing status. This phase stops before that work.
