---
status: done
priority: low
added: 2026-12-08
---

# Tag-partner mending slice (hot-dot-tag-partner-mending-slice)

Parent: [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Dark flag `HOT_PARTNER_ENABLED` (default false, src/core/data/arcade.ts): a mending rider (steal-health, itself behind `HOT_ENABLED`) heals the attacker's living tag partner with the largest HP deficit instead, when that deficit exceeds the attacker's (`mendTarget` in over-time.ts, integer math, no RNG). Flags off: no behaviour change, no SIM bump, goldens/baselines untouched. Tests: `src/core/sim/systems/arcade/ot-hot-partner.test.ts` (flag on/off, downed partner, tie, mutation-proofed). Balance compare 2v2: not-run (flags off, code path unreachable).
