---
status: done
added: 2026-12-10
sim: yes
priority: low
---

# Board concede end reason

Goal: Concede is recorded as endedBy 'wipe' because src/core has no concede reason; add one. Needs an owner decision (sim change).

Files: src/core match end reasons (frozen index), src/game/app/board-controller.ts.

Test: A test that a concede records the new reason; goldens re-recorded only with a stated reason.

Acceptance: Concede is recorded with its own endedBy reason. Blocked on the owner.

Decision (2026-12-16, builder, owner pre-approved): added 'concede' to the EndedBy string union in src/core/board/board.ts (a string union, no numeric index, so existing values are unchanged). board-controller records it; board-run load accepts it; the win line reads 'wins by concession'. The board model is outside the fight sim: no SIM_VERSION bump, goldens untouched.
