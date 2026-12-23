---
status: idea
added: 2026-12-23
priority: medium
size: S
sim: dark
class: feature
parent: mvc-dash-roll-cancel
---
# Per-hero super jump cooldown override (dark)

Parent: [mvc-dash-roll-cancel](mvc-dash-roll-cancel.md) (the SUPER_JUMP_ENABLED row of docs/design/dark-flags.md).

Goal: a per-character super jump cooldown override (integer ticks, LUT keyed by character id, default the global SUPER_JUMP_COOLDOWN_TICKS), read where the cooldown is applied (`src/core/sim/systems/arcade/dash.ts`). Only rokcore gets an entry: the global sweep (300/360/420/500, Hard AI, 16 seeds) was NO-GO and rokcore is the only hero that recurs (-7.9 to -11.2 pp). SUPER_JUMP_ENABLED stays off: no SIM_VERSION bump, goldens and baselines untouched.

Measure (flag on locally, not committed): `pnpm balance:compare --ruleset arcade --roster full --ai-level hard` for rokcore 240 and 200 at global 300. GO only if no hero moves 5 pp or more.
