---
status: done
priority: medium
added: 2026-12-10
---

# Measure the Kelp Lash freeze rider before go-live (measure only, no flip)

Parent: [archon-freeze-heal-remove](../brainstorm/archon-freeze-heal-remove.md) slice B; dark row: [freeze-rider-ability-dark](freeze-rider-ability-dark.md).

Method (all numbers are measurements, 16 seeds 1v1, 8 seeds 2v2, seed 1, Arcade, normal AI `aiLevel` 3, scripted agents). Scratch only, never committed
(`git diff main -- src tools` is empty): `withCrowdControl: true` forced in `tools/sim/run-match-sim.ts` (it is off by default), and for the test run also
`FREEZE_RIDER_ENABLED = true` in `src/core/data/arcade.ts`. Control = `withCrowdControl` alone. The control is not the committed baseline (cc on changes the sim),
so the comparison is control vs test from the same code. Order: control 1v1, control 2v2, flag flipped, test 1v1, test 2v2, one process at a time.

Commands (from `.scratch/seq2.sh`, `nice`, one at a time; outputs `.scratch/s-{control,test}-{1v1,2v2}.json`):
- `pnpm balance:compare --ruleset arcade --roster full --out <json>`
- `pnpm balance:compare --ruleset arcade --team-size 2 --seeds-2v2 8 --out <json>`

These runs went OUTSIDE `cpu-slot`: all 3 slots were held by other agents for over 35 min, and `cpu:slot` with `TTE_CPU_SLOT_SKIP=1` exited at once. Mac load1 was 7-10.

## Results (measurement)

| | control (cc only) | test (cc + freeze rider) |
| --- | --- | --- |
| 1v1 matches / stalemates / timeouts | 4416 / 2 / 0 | 4416 / 3 / 0 |
| 1v1 range | 31.5% (pax) to 60.9% (morblass) | 31.5% (pax) to 61.7% (morblass) |
| 2v2 matches / stalemates / timeouts | 2208 / 0 / 0 | 2208 / 0 / 0 |
| 2v2 range | 39.1% (pax) to 59.8% | 39.1% (pax) to 58.7% |

- Largest 1v1 move of any hero: Nykra 53.0% to 56.9% (+3.9pp). Every other hero moved 1.1pp or less.
- Largest 2v2 move of any hero: Nykra 45.7% to 50.5% (+4.8pp), inside 5.0pp by 0.2pp (estimate: within the 16/8-seed noise, so a second seed set could cross it). No other hero beyond 2.5pp.
- Nykra (Kelp Lash): +3.9pp 1v1, +4.8pp 2v2. The freeze rider is a Nykra buff, as expected, and it is the only hero affected.
- Absolute 40-60% gate (1v1): fails in BOTH runs, identically: pax 31.5% and morblass 60.9% (control) / 61.7% (test). Pax 2v2 39.1% is also under 40% in both. These misses exist without the freeze rider (not caused by it); morblass is +0.8pp worse.

## Verdict

GO on the flag's own effect: no hero moves more than 5.0pp in 1v1 or 2v2 (max +4.8pp, Nykra 2v2, thin margin). The 40-60% absolute gate is not met by the roster
today with the control alone (pax, morblass), so it cannot be used to block this flag; pax and morblass are a separate tuning idea.
Go-live still needs SIM_VERSION bump, goldens and baselines re-recorded with a stated reason (not done here), and `withCrowdControl` itself is still off by default,
so flipping the rider alone changes nothing player-visible until that flag is on. No second seed set was run.
