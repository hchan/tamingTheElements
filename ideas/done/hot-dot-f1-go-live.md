---
status: done
added: 2026-12-15
priority: medium
sim: yes
size: S
---

# hot-dot F1: go live with bleed (cap 2) and melee mending

Step F1 of [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). M1 ([hot-dot-m1-measurement](../done/hot-dot-m1-measurement.md)) said GO for bleed (arm BB, cap 2 stacks) and melee mending (arm H), NO-GO for static (pax +5.4 pp in 2v2). Flip `BLEED_ENABLED` (bleed spec cap 3 -> 2) and `MELEE_HOT_ENABLED` to true in one SIM_VERSION bump (165 -> 166); `STATIC_ENABLED` stays off. Re-record the Arcade goldens and baselines, update the dark-flags ledger and tests that pin the flags. Test: `src/core/sim/systems/arcade/ot-go-live.test.ts` (failed before the change: 3 of 3).
