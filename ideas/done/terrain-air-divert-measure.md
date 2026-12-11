---
status: done
priority: low
added: 2026-12-10
---

# Measure the dark air-divert flag (measure only, no flip)

`TERRAIN_AIR_DIVERT_ENABLED` (src/core/sim/systems/arcade/terrain.ts:121) was flipped to true in a local scratch edit (reverted with
`git checkout`; `git diff main -- src tools` is empty) and run through `balance:compare` (Arcade, normal AI `aiLevel` 3, scripted
agents, seed 1; all numbers below are measurements). Commands, one at a time, `TTE_CPU_LOAD_WAIT=1`:

- 1v1: `cpu:slot tsx tools/sim/balance.ts --ruleset arcade --roster full` (24 heroes, 16 seeds, baseline `arcade-full-baseline.json`)
- 2v2: `tsx tools/sim/balance.ts --ruleset arcade --team-size 2` (8 seeds, baseline `arcade-2v2-baseline.json`)

The 2v2 test run went without `cpu-slot` (it cancelled: the worktree branch equalled main, "already merged"); it was still
one process alone from this session. Gate: 1v1 every hero 40-60%; 2v2 every hero within 5.0pp of baseline.

## Controls (flag off)

Both reproduce the committed baselines at +0.0pp for every hero (1v1 range 41.3% treenoc to 57.9% morblass; 2v2 40.2% cyclonius to 57.6% wispera).

## Dilution

The air patch exists only on air stages (`1 + rng.int(4)` stage draw, so about 25% of matches, estimate from the draw, not counted), and
the divert applies to non-air shots only. The test therefore measures roughly a quarter of the matches; effects are diluted by
about 4x against an air-only schedule.

## Flag ON

- 1v1: GO. Range 41.3% (abyssor) to 57.2% (zephra), all inside 40-60%. Largest moves: zephra +3.0pp, lavax -3.0pp, morblass -2.7pp,
  glimmaw -2.2pp. Stalemates 2 -> 1. Style finding (report only): air stage melee vs ranged trio gap -0.106 over 0.1.
- 2v2: GO by a hair. Largest moves: fiara -4.9pp (53.3% to 48.4%), zephra +4.4pp, lavax -4.4pp, morblass -3.3pp, nykra +3.2pp;
  none reach 5.0pp. Stalemates 0 -> 0. Style: bottom 6 heroes all one style (report only).

## Verdict: GO (marginal)

Both gates pass, but fiara sits 0.1pp inside the 2v2 limit and the effect is diluted to about 25% of matches, so the margin is
within the sampling noise of 8 seeds (estimate: single-hero moves under about 3-4pp are noise). The flip itself still needs
`SIM_VERSION` bump, golden and baseline re-records with the reason (sim hold applies); nothing was committed here. A 2v2 repeat
on other seeds before the flip would firm up the fiara number. Raw logs in the worktree `.scratch/` (ctl1, ctl2, on1, on2).
