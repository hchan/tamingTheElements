---
status: done
added: 2026-11-12
sim: yes (Arcade ability data, SIM_VERSION bump; goldens/balance) | size: small
priority: medium
---

# Ice Blast is the weakest damage source (0.6%)

From docs/ABILITY-AUDIT.md finding 3. Morblass' Ice Blast: 15 damage, slow -2 for 3 s, never exploited by the AI. Idea: shorten the cooldown, add a small Arcade stun/slow, or raise the slow.

## Measured (2026-12-09, main v132, ability:usage arcade, full roster, 2 seeds)

Arcade cooldown was already 350 ticks (with a 40-tick stun). Ice Blast is 0.30% of Arcade damage (379 casts, 152 hits, 40% hit rate, 15 damage per hit); the audit's 0.6% is stale.

| Cooldown (ticks) | Damage share | Morblass 1v1 (base 59.0%) | Morblass 2v2 (base 48.9%) |
|---|---|---|---|
| 350 (baseline) | 0.30% | 59.0% | 48.9% |
| 300 | 0.32% | 58.7% | 44.6% (-4.3 pp, over the 3 pp guard) |
| 200 | 0.48% | 63.3% (over 60%) | not run |

Cooldown is a weak lever: only about 40% of casts hit at 15 damage. A real lift needs damage per hit or hit rate, plus a Morblass trim elsewhere.

Closed 2026-12-10: attempted, balance band missed, not shipped (post-release if reopened)
