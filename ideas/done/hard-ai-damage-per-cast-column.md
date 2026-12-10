---
status: done
priority: low
added: 2026-12-10
---

# Hard AI damage per cast column (hard-ai-damage-per-cast-column)

Tooling only, no change under `src/`. [hard-ai-spread](../brainstorm/hard-ai-spread.md) names value per cast as the likely Hard-AI lever (cast rate is not the gap, see [hard-ai-usage-l5-vs-l3](hard-ai-usage-l5-vs-l3.md)).

Done: `tools/sim/ability-usage.ts` rows now carry `damagePerCast` (damage / casts, 0 when casts is 0), printed as the `dmg/cast` column and written to the JSON. New pure `compareLevels(a, b)` pairs rows of two runs by race and slot and returns the damage-per-cast delta (b minus a). Tests in `tests/repo/ability-usage.test.ts`.

Follow-up: run the L5 vs L3 measurement and feed the deltas into hard-ai-spread (not run here).
