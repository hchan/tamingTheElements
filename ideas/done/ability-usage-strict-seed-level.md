---
status: done
priority: low
added: 2026-12-08
---

# ability-usage: strict --seed, --ai-level and --ruleset

`tools/sim/ability-usage.ts` validated only `--seeds` (ability-usage-seeds-nan). `--seed` and `--ai-level` went through `Number(...)` unchecked and any
`--ruleset` typo silently ran Arcade. Export a pure `parseUsageArgs(values)` that throws naming the flag; main turns the throw into exit 2.
