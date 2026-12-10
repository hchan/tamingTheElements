---
status: idea
added: 2026-12-10
sim: yes
priority: low
blocked-by: owner
---

# Board concede end reason

Goal: Concede is recorded as endedBy 'wipe' because src/core has no concede reason; add one. Needs an owner decision (sim change).

Files: src/core match end reasons (frozen index), src/game/board-controller.ts.

Test: A test that a concede records the new reason; goldens re-recorded only with a stated reason.

Acceptance: Concede is recorded with its own endedBy reason. Blocked on the owner.
