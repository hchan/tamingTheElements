---
status: idea
priority: low
added: 2026-12-14
sim: yes
size: S
---

# survival-start-life

Goal: Add an optional `lifePm` per `Roster` entry (start life in per-mille, default 1000). `spawnTeam` sets `s.hp` to `floor(maxHp * lifePm / 1000)`, at least 1, and leaves `maxHp` and `restCap` unchanged. `headerFromSetup` copies `lifePm` only when it is set. Bump `SIM_VERSION` (165 to 166, with a reason in the commit). This gives Survival its carried-over health.

Files: src/core/sim/match.ts (112 lines), src/core/replay/format.ts, src/core/version.ts, plus a new src/core/sim/match-start-life.test.ts

Test: Without `lifePm`, hp equals maxHp (existing goldens are unchanged and are not re-recorded); with 500, hp is half and maxHp is full; values of 0 or below clamp to 1 and values above 1000 clamp to 1000; a replay header with `lifePm` survives the round trip and verifies.

Acceptance: Full gate by hand (src/core), including golden replays in all engines and `pnpm test:legacy`. No Date, Math.random or trig. If replay parsing (the save/valibot schema) needs the field too, it becomes a 4th file; stop and report rather than growing the slice further. If the bump turns out to need re-recorded goldens, re-size the slice as M and give it to the Opus planner instead.
