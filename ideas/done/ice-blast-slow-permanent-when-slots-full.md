---
status: done
added: 2026-12-17
priority: medium
---

# ice-blast-slow-permanent-when-slots-full

Goal: in src/core/sim/systems/status.ts, onProjectileHit for `ice-blast` lowers the victim's speed before `addSlot`; addSlot silently returns when all 8 slots are full, so the slow is never restored (permanent).

Why: existing behaviour, found by the mutation audit swap/status tests. Sim-adjacent: design call needed, and touching sim may change goldens (owner decision).

Acceptance: apply the slow only if addSlot succeeds, or pin with `it.fails` and record in docs/legacy/KNOWN-BUGS.md if it is a legacy bug.

Outcome (2026-12-18): pinned with an `it.fails` test and a KNOWN-BUGS.md row, no sim change; fix filed as ice-blast-slow-fix-sim-1219.
