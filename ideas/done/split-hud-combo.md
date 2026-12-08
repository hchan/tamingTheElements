---
status: done
added: 2026-12-01
---

# Split hud-combo.ts

## Problem

`src/game/hud/hud-combo.ts` is 310 lines, over the repo's keep-files-small target. It mixes the Phaser-bound placement loop with pure helpers (drawn-box maths, avoid-rect overlap test, bench-chip ceiling boxes, the test-probe entry builder).

## Proposed fix

Move the pure chunk into `src/game/hud/hud-combo-probe.ts` (`textBox`, `copyBox`, `coveredBy`, `benchChipCeil`, `comboProbeEntry`). `hud-combo.ts` imports them and drops to about 270 lines. No visual or behaviour change, no per-frame allocation added (the probe entry stays test-only).

## Test

New `src/game/hud/hud-combo-probe.test.ts` covering each moved function; mutation check by breaking one function and seeing the test fail. Existing hud-combo tests stay unchanged.
