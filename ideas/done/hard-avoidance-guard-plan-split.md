---
status: done
priority: low
added: 2026-12-10
---

# Hard avoidance tool: guard presses by plan (hard-avoidance-guard-plan-split)

Parent [hard-ai-target-avoidance-plan-split](hard-ai-target-avoidance-plan-split.md). Tool-only, no src change.

- `notePress` counts, once per shot, the first guard press on a threatening shot into `guardPlans`, inferred from ticks to impact (`impactIn`): reflex <= ARCADE_AI_REFLEX_TICKS, parry <= Hard's parry timing knob (`PARRY_MAX_TICKS`), guard <= ARCADE_AI_GUARD_AT, else early. Printed as "inferred"; bucket totals unchanged.
- Test: one press per window lands in its own plan, buckets untouched.
