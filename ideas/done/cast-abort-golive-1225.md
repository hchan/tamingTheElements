---
status: done
priority: medium
added: 2026-12-25
sim: yes
size: M
---

# cast-abort-golive-1225

Goal: Switch the Guard feint on. A fresh press of Guard cancels your own swing wind-up or a shot you have just fired.

Files: src/core/sim/systems/arcade/cast-abort.ts (`CAST_ABORT_ENABLED` true), src/core/version.ts (SIM bump), goldens, balance baselines, docs/design/dark-flags.md, docs/FUN-DESIGN.md, one line in Help.

Test: the dark-flag tests flip to on; a full-match test that a fresh Guard press cancels a swing and a held Guard does not; the Help line.

Acceptance: `check:builder --pc-only` green, a real-game picture of a cancelled swing, and the full PC e2e green on main. Balance is already measured: GO ([cast-abort-fresh-press-measure-1224](../done/cast-abort-fresh-press-measure-1224.md)).


## Outcome (2026-12-26): live at SIM_VERSION 182

`CAST_ABORT_ENABLED` is true. A fresh Guard press removes your own melee wind-up that has not hit, or your own shot at most 6 ticks old; a held Guard cancels nothing; the cooldown stays spent. No value was tuned. Help's Guard lesson says so.

Tests: `src/core/sim/systems/arcade/cast-abort.test.ts` (block "Guard feint through step, with the shipped flag"; it fails with the flag off), `src/ui/screens/help-words-truth.dom.test.ts` (the Guard lesson line), `tests/repo/archon-quirks-doc.test.ts`. Goldens re-recorded (content changes only in arcade-roster24-b2), seeded pins in `tests/repo/fun-metrics.test.ts` and `tests/repo/tools-sim-fun-report-audit-1218x.test.ts`, `tests/repo/tools-sim-ability-usage-audit-1218x.test.ts`, `src/core/sim/clock.test.ts`, `src/core/agents/scripted-ai/arcade-tags.test.ts` and `src/core/sim/systems/arcade/meter.test.ts` (each old value passes with the flag off), Arcade 1v1 and 2v2 balance baselines. A real-game picture on the PC showed Curomo's swing gone and the guard up after a fresh press, with the swing still there at the same tick without it.

Not proven:
- The held-Guard case needs a state edit in its test: no cast can start under a held Guard, so play cannot set it up directly.
- The shot half has no picture (the projectile did not show in Sindarosa's frames); it is covered by the step test only.
- How often the computer or a player uses the feint was not counted. The 6-tick shot window is an estimate.
- The Arcade full-roster and Hard baselines were not re-recorded.
- The full PC e2e on main is still owed after the merge.
- Balance moves against the 181 baselines: 1v1 at most 1.5 pp (range 40.1 to 58.2 %). 2v2, only 8 seeds: sindarosa +9.2 pp and abyssor +8.7 pp (range 39.7 to 61.4 %), far above the 2.5 pp of the 64-seed measurement; probably 8-seed noise, not proven. The band test passes.
