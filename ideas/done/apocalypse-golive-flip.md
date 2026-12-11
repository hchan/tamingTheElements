---
status: done
priority: low
added: 2026-12-10
---

# Apocalypse goes live (apocalypse-golive-flip)

Goal: flip `APOCALYPSE_ENABLED` on (src/core/data/arcade.ts), SIM_VERSION 155, re-record goldens and Arcade baselines, Help line.

Done (2026-12-10): `APOCALYPSE_ENABLED = true`. Nothing else gates it (the flag also enables the scripted AI hook and the observation field), so no `withX` wiring was needed in arcadeSetup, demoMatch, the balance tournament or record-golden. SIM_VERSION 154 -> 155 with a stated Re-record reason (version.ts). `golden:record` and `golden:record --ruleset arcade` re-run; `balance:record` re-run for arcade 1v1, `--roster full` and `--team-size 2`. Help "Super" lesson now says a full Super in the last seconds hits every enemy once. Event 88 (`apocalypse`) stays silent, mapped in src/game/audio/arcade-cues.ts (reason text updated).

Balance (measurement, balance:compare vs the old baselines with the flag on): arcade 1v1 all 24 heroes 41.3-57.9% (largest move 0.6pp); 2v2 max move 1.6pp (ishimi, wispera), all under 5.0pp; stalemates 2 -> 2 and 0 -> 0. Verdict GO, no retune.

Not in this slice (left in ideas/brainstorm/apocalypse-core-sim.md): Super-hold-30-ticks input, cue, view and word.
