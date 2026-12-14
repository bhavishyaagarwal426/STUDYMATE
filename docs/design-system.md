# Design system — Phase 1

## Visual direction

Warm paper, restrained purple actions, teal teaching cues, generous spacing, rounded panels, and diagrams drawn with theme tokens. The landing page pairs a two-line headline with an interactive source/whiteboard preview. Tool cards and language chips lead into the same authored lesson.

The primary action is “Get started free.” It leads to the free preview without pretending account creation is available. Illustrative quotes are explicitly labeled. Paid plans say “Coming later” and have no checkout.

## Theme architecture

There are six token palettes and eight selection modes. System resolves to Light or Dark. Auto Schedule resolves to Light or Dark using device-local time, with 19:00/07:00 defaults. Equal start/end values mean all-day Light. Custom schedules can cross midnight or stay within one day.

`packages/tokens/src/themes.ts` is the source of truth. CSS is generated using:

```sh
python3 scripts/generate-theme-css.py
```

Selections are validated, persisted locally, synchronized across tabs, and applied before first paint with an inline head script. A mounted provider watches system preference changes, local clock changes, and tab visibility. The profile API is a Phase 2 dependency; no account sync is claimed in this phase.

## Contrast

Use the exact tokens in `themes.ts`; the generated CSS contains their complete values. The automated checks cover body, muted, primary, accent, success, warning, and danger text on the three base surfaces; primary and body text on primary-soft; button foreground on primary; and interactive boundaries on base surfaces.

| Palette | Lowest allowed text ratio | Required minimum |
| --- | ---: | ---: |
| Light | 4.81:1 | 4.5:1 |
| Dark | 5.90:1 | 4.5:1 |
| AMOLED | 7.11:1 | 4.5:1 |
| Paper | 4.85:1 | 4.5:1 |
| Night | 6.40:1 | 4.5:1 |
| High Contrast | 7.69:1 | 4.5:1 |

All 162 permitted token combinations pass their 4.5:1 text or 3:1 control-boundary threshold. Decorative borders are not approved control boundaries. Disabled elements are visually dimmed and not interactive. These calculations cannot establish that every rendered state passes; the browser axe suite remains necessary.

## Typography and layout

Inter is the interface font. Reading text can use Inter, Literata, or Lexend. Latin subsets are self-hosted through npm packages. Indic/Urdu content currently uses system script fonts; bundled Noto subsets and translated content review remain follow-up work.

The root font defaults to 16px and can range from 14 to 28px. Layout dimensions use rem, flexible tracks, minmax, and logical properties. Reading paragraphs have a 70ch maximum measure, 1.6–2.2 line-height, and 0–0.12em adjustable letter spacing. Small marketing metadata is intentionally smaller than reading text; review it during the low-vision audit.

The stylesheet includes 360, 480, 768, 1024, 1280, and 1536px-equivalent rem breakpoints. Mobile navigation is persistent and includes safe-area padding. The desktop lesson has an outline, source pane, visual area, and teacher explanation; the mobile lesson stacks source, visual, and explanation.

Touch controls have a 2.75rem minimum target. Visible focus rings use primary. Dialogs use Radix focus trapping, Escape handling, accessible title/description, and focus restoration. Native details/summary provides FAQ keyboard interaction.

## Motion and limitations

Color transitions last 200ms. Reduced motion follows the OS and an explicit setting. The preview does not auto-play on arrival. Text narration is always available, and a polite live region announces step changes. Speech is optional; it does not provide word-level audio synchronization in this phase.

The comfort controls are a foundation subset: size, family, line height, spacing, reduced motion, and theme. Tint, ruler, paragraph focus, bionic reading, and blue-light overlays belong with the full lesson experience in Phase 4. They are not displayed as nonfunctional switches.
