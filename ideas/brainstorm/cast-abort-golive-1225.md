---
status: idea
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
