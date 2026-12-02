---
status: idea
added: 2026-12-02
sim: no
size: S
---
# Hero slot label and tile style badge under the 14 px floor

## Problem
`.heroSlotLabel` is `font-size: 0.7em` (`src/ui/styles/main/08-hero-panel.css:254`, about 11 px) and `.heroTile .heroStyle` (the melee / ranged
icon badge on each hero tile) is `font-size: 13px` (`src/ui/styles/main/07-hero-grid.css:129`). Neither is covered by
`src/ui/styles/picker-min-text.css`, so both stay under the repo's 14 px floor for player-facing text on desktop. Note: no TypeScript emits
`heroSlotLabel` today (grep of src finds only the CSS), so that rule is latent; the floor keeps it safe if a slot label returns.

## Proposed fix
Use `max(14px, <old>)`: `font-size: max(14px, 0.7em)` for `.heroSlotLabel` and `max(14px, 13px)` (i.e. 14px) for `.heroTile .heroStyle`.
The badge is absolutely positioned at the tile corner with an em-sized icon (1.1em), so check it still does not overlap the name
(`tests/e2e/hero-badges-shot.spec.ts`). Do not touch `picker-min-text.css`; `.heroFlag` is dead CSS and is left alone.

## Test
`tests/repo/hero-slot-label-min-css.test.ts` reads the two CSS files and asserts both declarations use `max(14px, ...)`.
Visual: `pnpm e2e -- tests/e2e/hero-badges-shot.spec.ts tests/e2e/picker-1920.spec.ts`.
