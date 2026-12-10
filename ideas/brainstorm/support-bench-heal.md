---
status: idea
added: 2026-11-28
priority: medium
---

# Support slice B: bench heal ability (sim)

Active hero casts an instant plus `mending` heal on the bench partner, per mille of partner max HP, clamped to `restCap`, halved above 70% HP, shared team support cooldown (about 400 ticks, estimate). Reuses over-time.ts. Needs slice A and the HoT work in hot-dot-abilities. Tests: clamp to restCap, refused in 1v1, venom scaling, tournament balance check. Sim: yes, SIM_VERSION bump, goldens and baselines re-recorded with reason.

Parent: [backline-support-abilities](../done/backline-support-abilities.md) (design and findings there).

## Slice done (support-bench-heal-slice, SIM_VERSION 142)

Elemental press plus `Cmd.down` with a living bench partner heals it: 250 per mille of max HP (halved above 70% HP, venom-scaled, clamped to `restCap`), mending with withOverTime, shared 400-tick support pool, SUPPORT_CAST_TICKS vulnerable cast; code in `src/core/sim/systems/arcade/bench-heal.ts`; emits `otPulse` (no new event kind).

## Remaining

- Tournament balance check (numbers are estimates) and AI use of the heal. Verified 2026-12-09 on main 8e3e828a1 (balance:compare, no retune, no re-record): arcade 1v1 --roster full is exactly on baseline (all deltas +0.0pp); all 24 heroes inside 40-60% (lowest treenoc 40.5%, pax 43.8%, abyssor 44.0%; highest morblass 59.0%, cyclonius 56.0%, glimmaw 55.8%); stalemates 4, timeouts 0. Arcade 2v2 (--team-size 2) is OUTSIDE the 5.0pp tolerance against the recorded baseline: brazgor 51.6 -> 58.7% (+7.1pp), kindrel 53.3 -> 47.3% (-6.0pp), wispera 62.5 -> 56.5% (-6.0pp); near misses curomo +4.8pp, treenoc +4.9pp; stalemates 1 -> 1. The 2v2 baseline predates SIM 142/143, so the drift is likely the bench heal and entry boost; Resolved by support-2v2-baseline-refit: 2v2 baseline re-recorded (all heroes inside the 2v2 band).
- Mending pulses on the bench clamp to maxHp, not `restCap`. Resolved by support-bench-heal-remaining-slice (no SIM bump, no hash moved): benched pulses clamp to `restCap`.
- AI use of the heal: built and PARKED OFF (`ARCADE_AI_BENCH_HEAL_ON` false) by support-bench-heal-remaining-slice after a NO-GO: with it on, arcade 2v2 moved 8 heroes past 5.0pp against main's baseline (umbrel +9.8 to 60.9%, quarrak -9.3, treenoc -7.0, cyclonius +6.5, hyalia -6.5, curomo +5.9, fiara -5.9, nykra +5.4). Needs a gentler trigger or a hero-aware retune before it goes on.
- HUD/audio cue and a tester-panel hint for the heal; a dedicated button instead of the down chord.
- Refused heal leaves the elemental press buffered; no refusal feedback yet.
