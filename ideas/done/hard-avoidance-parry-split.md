---
status: done
priority: low
added: 2026-12-10
---

# Hard avoidance tool: parry split (hard-avoidance-parry-split)

Parent [hard-ai-target-avoidance-plan-split](hard-ai-target-avoidance-plan-split.md). Tool-only, no src/core change.

- `tallyTick` counts a parried shot in `parried` as well as `blocked` (blocked stays guarded plus parried); the table has a `parry%` column after `blocked%`.
- Test in `tests/repo/hard-target-avoidance.test.ts`: one parried and one guarded guard-bucket shot give blocked 2, parried 1, plus the table line.
