---
status: in-progress
added: 2026-12-29
priority: medium
size: S
sim: no
class: visual
---

# training-and-online-fit-leftovers-1229

Goal: two leftovers of screens-fit-720-1229. A used Training page still scrolls about 42 px at 1280x720; the matched Online screen may hide controls below the fold.

## So far

Training: the arena gives up 30 px of height and the input history uses tighter lines (`src/ui/styles/training-layout.css`). Tests: `tests/repo/training-fit-720-css.test.ts` (fails on the old CSS) and no-scroll assertions in `tests/e2e/training-panel.spec.ts`.

Online: read in the code, no fault. In the matched state Back is hidden (`controlsFor`), the open-games list and its button are removed, and Ready, Leave and the hero picker come before Your name on the page.

## Owed before done

Both PC runs on 2026-12-29 were held behind a full run and stopped at the 5-minute limit, so nothing was seen in a browser. Run `corepack pnpm e2e -- tests/e2e/training-panel.spec.ts`, look at a 1280x720 shot of the used page, and measure the matched Online screen at 1280x720.
