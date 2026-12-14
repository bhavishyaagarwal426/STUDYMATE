# Phase 1 delivery report

## Goals

- [x] Create the pnpm/Turborepo workspace and shared core, token, UI, and config packages.
- [x] Author the Next.js landing page and responsive shell.
- [x] Implement eight appearance selection modes backed by six complete palettes.
- [x] Apply persisted appearance before first paint; validate corrupted preferences.
- [x] Add appearance and reading controls with keyboard-accessible dialogs.
- [x] Scaffold twelve locale catalogues, routes, language switching, and Urdu RTL.
- [x] Add an authored, interactive lesson preview so primary buttons have a real destination.
- [x] Supply setup instructions, CI, unit/E2E/a11y configurations, and full source document.
- [ ] Install dependencies and generate a real lockfile on a networked machine.
- [ ] Run full lint, semantic typecheck, production build, and browser/a11y suites.

## What to expect

At desktop widths a warm off-white page has a compact StudyMate header, language selector, appearance control, and purple start button. The hero has large dark/purple text on the left and a white teaching preview on the right. The preview shows an original passage, a plant diagram, narration, and playback controls.

Below it are input-format labels, three explanatory cards, five tool cards, twelve script-native language links, learning principles, explicitly illustrative learner stories, three future plan cards, expandable questions, and a final invitation to try the demo. There are no active payments or uploads.

On a phone, the hero stacks vertically. Cards reflow, source content stacks at narrow widths, and bottom navigation offers Home, Study tools, Try demo, and Reading comfort. The dedicated lesson screen stacks the source and visual panes below its heading. Appearance settings remain reachable in the top bar and navigation.

## Run and verify

See README for the three setup commands. For an installed project, run `pnpm check`, install Playwright Chromium, and run `pnpm test:e2e`.

Locally executed checks:

- Eight dependency-free Node tests passed, including executing the actual inline bootstrap in an isolated JavaScript context.
- All 162 supported color-token combinations passed their thresholds.
- Twelve JSON catalogues parsed; explicit static translation references resolved to the English catalogue.
- CSS palettes matched the TypeScript source of truth.
- TypeScript/TSX syntax checks passed using cached TypeScript (this is not semantic typechecking).

Environment limitation: npm registry resolution failed with EAI_AGAIN. Next.js and pnpm were not installed. No build, lint, full typecheck, Vitest, Playwright, axe, Lighthouse, or browser screenshot result is claimed.

## Known limitations

1. Account/profile theme synchronization needs Phase 2 authentication and database storage.
2. Translation completeness and linguistic review are unfinished, including some Hindi strings. Ten catalogues are deliberately small scaffolds and inherit English. Indic fonts use device fallbacks.
3. Lesson content is fixed and original. Uploads, live AI, source citations, saved progress, cross-device sync, and word-level speech alignment are later phases.
4. No production privacy/terms/contact/social destinations are invented. Legal pages and actual contact configuration come before launch.
5. Production performance, keyboard/screen-reader behavior, actual zoom, color transitions, mobile overflow, and speech need browser/device verification.
6. No lockfile exists until dependency installation succeeds. CI currently bootstraps it without frozen mode; commit it and enable frozen installation before release.
7. Security headers are a baseline. The inline-script CSP allowance must be revisited before rendering user or AI content.

## Manual verification checklist

- Tab from the skip link through navigation, all lesson controls, and the dialog; check Escape and focus return.
- Try every palette on both pages, including native selects and open FAQs.
- Reload with a saved dark/AMOLED selection and watch for a wrong-theme flash.
- Change OS appearance in System mode; cross a schedule boundary; alter preferences in another tab.
- Block localStorage and try a corrupt stored JSON value.
- Use Hindi and Urdu on a device with the relevant script fonts installed.
- Test 200% browser zoom, 28px root text, 360px width, landscape, and a notched phone.
- Use a screen reader to navigate landmarks, source text, narration, progress, and understanding feedback.
- Try browser voice, turn it off, pause, navigate, and confirm all narration remains readable.
- Check the Network panel for unexpectedly remote resources.

## Next

Phase 2: Supabase Auth, database schema/migrations, education/language/preferences onboarding, settings, and consent-aware profile handling. The implementation pauses here until the user requests that phase.
