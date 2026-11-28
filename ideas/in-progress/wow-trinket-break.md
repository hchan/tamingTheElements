---
status: in-progress
added: 2026-11-12
---

# Break-free trinket

Source of the idea: World of Warcraft arena PvP. A once-per-fight, long-cooldown break out of any root, stun or freeze (WoW PvP trinket, about 2 minutes). Gives a defence to Snag and freeze so Snag stays fun to use. Compare with the Guard and dash-out options.

## Findings (2026-11-28, read-only pass, no src/core change)

Measured by reading `src/core/sim/systems/arcade/cleanse.ts`, `cc.ts` and FUN-DESIGN 2.26. Nothing was run in the sim.

- **The break-free already exists in part: the common Cleanse (2.26, SIM_VERSION 47).** `Cmd.cleanse` (bit 9) ends own Snag root (75-tick post-root immunity follows), Puddle/Ice Blast/tidal slows, silence (flag `withCrowdControl`) and burning/venom (flag `withOverTime`). Cooldown 500 ticks (10 s), per character (`ArcadeE.cleanseReadyAt`), reset each round.
- **Gap 1, stun and freeze.** `castCleanse` returns unless `isFree`, so a stunned hero cannot press it, and `cleansableCc` counts silence only. Iced (freeze), daze and downed are not cleansable; daze has its own mash-out (`DAZE_MASH_TICKS`), iced shatters on a hit. So "break out of stun or freeze" is not met; only the root half is.
- **Gap 2, cost model.** WoW is about 2 min, once per fight; Cleanse is 10 s and spammable, so it is a cheap counter, not a trinket. A trinket needs a once-per-round (or 25 s+) slot that bypasses `isFree`, a new `ArcadeE` field, an event, an immunity window, a SIM_VERSION bump and golden re-record.
- **Decision needed:** make Cleanse the trinket (longer cooldown, usable while stunned) or add a second button. Either touches `cleanse.ts`, `stun.ts`, `data/arcade.ts`, AI `cleanseSensible`, baselines and goldens: sim-changing, Opus plan, bundle WA-1 (serial with other SIM bundles).

Follow-ups (max 2):
1. Opus planner for the WA-1 trinket: Cleanse-as-trinket versus a second once-per-round slot, with balance and golden impact.
2. Measure Snag/freeze escape rates (`sim:match`, Cleanse AI on versus off) before choosing the cooldown.
