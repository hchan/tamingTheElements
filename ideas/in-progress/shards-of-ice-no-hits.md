---
status: in-progress
added: 2026-11-13
---

# Curomo Shards of Ice scores no hits

`pnpm ability:usage` shows Curomo's slot 1 (shards-of-ice, omni) cast 175 times (2 seeds x 66 pairings) with 0 `hitConfirmed` events and 3% uptime, while Ishimi's omni Circus of Slime lands 2.4 hits per cast. Find out whether the fan never reaches the opponent (reach, the AI's omni rule in `wantsSelfCast`, OMNI_DX 400) or hits without an event, then fix the AI or the data.

## Findings (2026-11-28, measurement)

Probe: `.scratch/shards-of-ice-no-hits/probe.ts` (Curomo vs each of 11 other legacy heroes, 2 seeds, scripted AI level 3).

- **Arcade (the `ability:usage` default): the fan is never cast.** 0 shard bullets spawned in 131 slot-1 casts (measurement). In Arcade, Snag (`entangling-vines`, melee) replaces Curomo's slot 1 (`ARCADE_SNAG_SLOT.curomo = 1`, `slotAbility`), so the "175 casts, 0 hits, 3% uptime" row was Snag casts labelled with the Classic data ability. Snag itself scores 0.89 hits/cast (116 hits / 131 casts, measurement).
- **Classic: the fan does land.** 24 casts, 192 bullets, 48 damage events = 2.0 hits/cast (measurement), same as Ishimi's omni. Classic emits no `hitConfirmed`, which is why the usage tool shows 0 hits there.
- Cause: a tool labelling bug, not sim geometry, AI or data. No sim fix, no SIM_VERSION impact, no KNOWN-BUGS entry.
- Fix (tools only, `tools/sim/ability-usage.ts`): `emptyUsage(races, arcade)` labels the Snag slot `entangling-vines` in Arcade. Post-fix Curomo row: slot 1 `entangling-vines` 131 casts, 0.89 hits/cast, ok.
- Side note (existing, not changed): Arcade Curomo has no omni fan at all; Shards of Ice is Classic-only.
