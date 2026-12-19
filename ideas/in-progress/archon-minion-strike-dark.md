---
status: in-progress
added: 2026-12-18
priority: medium
sim: yes
---

# Minion strike timing, dark (first part of Slice C)

From `ideas/brainstorm/archon-adept-minion-foundation.md` (Slice C). Add `damage` and `strikeEvery` columns to `MinionRow` and a pure `minionStrikeDue(armTick, now, row)` in `trap-minion.ts`. Not wired into `stepMinion` (armAt becomes -hp after arming, so the arm tick is not stored); MINIONS_ENABLED stays false and MINION_HERO_ROWS stays empty, so no hash moves. No SIM_VERSION bump. Upkeep left alone (owner decision).
