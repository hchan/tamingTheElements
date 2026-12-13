---
status: done
priority: low
added: 2026-12-10
---

# Hard avoidance tool: unseen hits and id reuse (hard-avoidance-unseen-and-id-reuse)

Parent [hard-ai-target-avoidance-plan-split](hard-ai-target-avoidance-plan-split.md). Tool-only, non-sim: `tools/sim/hard-target-avoidance.ts`.

- The table now prints a second hit rate that includes `unseenHits` (hits from shots never seen threatening) next to the existing one.
- The per-tick tally is the exported pure `tallyTick(seen, enemyPrev, enemyNow, events, tid, tally)`. A projectile id freed and respawned in the same tick (new owner, or a position jump beyond the speed, `isIdReuse`) counts as `idReuse` and its old entry is dropped, so the new shot inherits no bucket.
- Fixture traces in `tests/repo/hard-target-avoidance.test.ts` cover both.

Still open in the parent: guard presses split by AI plan (size M).
