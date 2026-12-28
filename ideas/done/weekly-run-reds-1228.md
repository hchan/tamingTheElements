---
status: done
added: 2026-12-28
priority: high
size: medium
sim: no
class: bug
---

# Each of the six browser tests red in the weekly run of 28 December is fixed as a game fault or as an out-of-date test

## Goal

The weekly extended browser run `raw-20261228-170008-full-693044` (code `cf53a917de`) had six tests failing twice and five
flaky. For each of the six, find out whether the game is broken for players or the test is out of date, and fix the right one.

## Files

- `tests/e2e/headless-fixed-tick-shots.spec.ts`
- `tests/e2e/stage-hazards-rest.spec.ts`
- `tests/e2e/support/stage-hazard-cases.ts`
- `tests/e2e/hero-portrait-shot.spec.ts`
- `tests/e2e/parity/helpers.ts`
- `tests/e2e/terrain-chips-water.spec.ts`

## Progress

- 2026-12-28: started; merged `worktree-spoken-when-stepped-1228` to test the hazard warnings on top of it.
- 2026-12-28: diagnostics run on the PC (`raw-20261228-173734-short-0d463c`), then fixes; no game code changed by this idea.
- 2026-12-28: all six passed twice on the PC: hazards and chips `raw-20261228-175541-short-c1b4d2`, World Tour portrait
  `raw-20261228-183308-short-ed83c6`, camera shake `raw-20261228-190630-short-aa2b96`.

## Outcome

None of the six was left as a game fault by this idea.

- Camera shake, `tests/e2e/headless-fixed-tick-shots.spec.ts`: test racing the frame. Shake is not gone; a 250 ms shake is one
  or two SwiftShader frames (350-580 ms each on the PC), over before a round trip reads it. The test now reads `shaking()` in
  the same task as the blow and records the drawn offset in the page, frame by frame.
- Stage hazards water, earth and air, `tests/e2e/stage-hazards-rest.spec.ts`: spoken lines were held while a fight was stepped
  by hand; fixed by `spoken-when-stepped-1228` (test unchanged). The hazard warning is the last line spoken, so nothing
  replaces it.
- World Tour portrait, `tests/e2e/hero-portrait-shot.spec.ts`: test racing the splash, which leaves by itself after 1.2 s while
  the battle boot stalls the page. `tests/e2e/parity/helpers.ts` now skips it with one in-page click.
- Water chips, `tests/e2e/terrain-chips-water.spec.ts`: out of date since the element gems (45e1c9ac70). On this seed the shown
  chip's other slot holds the centre gem, so it fades under a fighter instead of flipping.
