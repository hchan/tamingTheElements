---
status: done
added: 2026-12-02
---

# First-run hint is 11px in short landscape windows (sim no, size S)

## Problem
`src/ui/styles/main/10-help-first-run.css:131-137` sets `.firstRunHint { font-size: 11px }` inside `@media (max-height: 500px)` (desktop short-landscape windows). That is below the repo's 14px floor for player-facing text, and no `max(14px` rule covers `.firstRunHint` (the base rule at line 62 uses `clamp(16px, 1.5vh, 24px)`; the 501-800px query at line 107 uses 16px). The card is the only first-run onboarding text, so it is unreadable exactly where it is smallest.

## Proposed fix
Change the 11px to 14px in that query, in that file only. At 500px height the strip sits at `bottom: 16%` (80px); check it does not overlap the HUD (top) or the controls bar, and tighten padding or line-height if it does.

## Test
`tests/repo/first-run-hint-short-landscape-css.test.ts` reads `10-help-first-run.css`, extracts the `@media (max-height: 500px)` block and asserts its `.firstRunHint` font-size is at least 14px. `tests/e2e/first-run-hint.spec.ts:31` only uses a 1280x720 viewport, so no e2e viewport at 500px or less exists yet.
