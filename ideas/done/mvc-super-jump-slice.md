---
status: done
priority: low
added: 2026-12-08
---

# MvC super jump slice (dark)

Goal: an MvC2-style super jump in Arcade, behind `SUPER_JUMP_ENABLED` (default false). Built as a committed leap (dash plus up+down chord) because the arena has no height axis: reach `SUPER_JUMP_SPEED_MULT_PM`, rest `SUPER_JUMP_RECOVERY_TICKS`, cooldown `SUPER_JUMP_COOLDOWN_TICKS`, no i-frames. `rollMark` holds the negated dash end, so no state layout change and no SIM_VERSION bump while dark. Tests: tests/repo/super-jump-dark.test.ts. Parent idea: ideas/brainstorm/mvc-dash-roll-cancel.md.
