---
status: done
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

## Outcome

Done 2026-12-29. `tests/e2e/training-panel.spec.ts` passed on the PC (3 of 3) and its 1280x720 shot of a used page shows the whole page with the Motion line in view: `docs/qa/training-fit-720-1229.png`. Test: `tests/repo/training-fit-720-css.test.ts`. The matched Online screen was judged from the code only, not measured on screen.
