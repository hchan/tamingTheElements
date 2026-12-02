---
status: idea
added: 2026-12-02
sim: no
size: S
---
# Hero tile badges under the 14 px floor

## Problem
Three hero-picker badges compute under 14 px on desktop and are not covered by the floor rules in `src/ui/styles/picker-min-text.css`:
`.heroFlag` is 0.6em (about 9.6 px, `src/ui/styles/main/07-hero-grid.css:164`); the "Locked" badge `.heroTile[aria-disabled='true']::after`
is 0.65em (`07-hero-grid.css:39`); `.heroTileDone` is 0.65em (`src/ui/styles/main/08-hero-panel.css:342`).

## Proposed fix
Add the three selectors to the shared floor rule in `picker-min-text.css` (`font-size: max(14px, var(--pmt-em))`) with `--pmt-em` 0.6em / 0.65em / 0.65em,
and keep the badges from overlapping the tile name (padding or position tweak if needed).

## Test
Extend `tests/repo/picker-min-text-css.test.ts` so the shared floor selector list contains all three and the em ratios are kept. Real-game
screenshot of the picker via `tests/e2e/picker-1920.spec.ts`.
