---
status: done
added: 2026-11-28
---

# Ability cue shots

`tests/e2e/ability-cue-shots.spec.ts` (P2, long gate: visual) casts the Chaos Orb (Eternal Void foe, secondary) and Boulder Roll (Quarrak,
secondary) in a manual-stepped Versus arena and writes `chaos-orb-t{2,8,16}.png` and `boulder-roll-t{2,10,24}.png` to the test output dir
(or `SHOT_DIR`). View only, no src/core change. Visibility verdict is in the work package report.
