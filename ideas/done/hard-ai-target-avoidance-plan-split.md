---
status: done
added: 2026-12-10
sim: no
priority: low
---

# Hard AI target avoidance plan split

Goal: Close gaps in tools/sim/hard-target-avoidance.ts: guard presses are not split into AI plans (PARRY/DODGE/reflex), unseen hits understate the hit rate, and projectile id reuse within a tick goes undetected. Parent: hard-ai-spread.

Files: tools/sim/hard-target-avoidance.ts and its test.

Test: Tool test with a fixture trace covering each of the three gaps.

Acceptance: Guard presses are reported per plan, unseen hits are counted, and id reuse within a tick is detected.

## Progress 2026-12-10 (hard-avoidance-unseen-and-id-reuse)

Gaps 2 and 3 done in the tool (unseen-inclusive hit rate, `tallyTick` with `idReuse`; see ideas/done/hard-avoidance-unseen-and-id-reuse.md). Open: guard presses split by AI plan, size M.

## Progress 2026-12-10 (hard-avoidance-parry-split)

Parried shots are now counted apart from guarded ones (`parried` per bucket row, `blocked` stays the total, new `parry%` column); see ideas/done/hard-avoidance-parry-split.md. Open: the per-AI-plan split.

## Result 2026-12-10 (hard-avoidance-guard-plan-split)

Last gap closed: guard presses are split into inferred plans (reflex, parry, guard, early); see hard-avoidance-guard-plan-split.md. All three gaps done.
