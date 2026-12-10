---
status: done
priority: low
added: 2026-12-08
---

# Summon moth: go-live slice (NO-GO)

Goal: decide go-live of `withSummons` by measurement. Method: a scratch-only edit adding `withSummons: true` to the arcade flags in `tools/sim/run-match-sim.ts` (reverted), then `TTE_CPU_LOAD_WAIT=1 pnpm balance:compare` (SIM_VERSION 150, 16 seeds 1v1, 8 seeds 2v2; no 16-seed 2v2 option exists in the tool).

Verdict: NO-GO. Flag stays OFF; no heroes retuned, no SIM bump, no goldens or baselines touched.

Arcade 1v1, full roster (24 heroes, band 40-60 %): Ouroth 62.2 % is outside (baseline 51.6 %, +10.6pp). Also over the 5pp tolerance: Brazgor 59.0 % (+14.2pp), Hyalia 55.0 % (+5.5pp), Kindrel 52.4 % (+6.2pp), Quarrak 46.5 % (-6.2pp), Rokcore 45.9 % (-7.4pp), Wispera 40.2 % (-5.5pp, barely inside 40-60). Fiara 51.9 % (+3.3pp) is inside. The baseline is shared with main, so part of this drift may predate the moth (not measured: no flag-off control run).

Arcade 2v2 (released roster, 5.0pp tolerance): FAIL for Abyssor 42.4 % (-12.5pp), Brazgor 63.0 % (+7.0pp), Curomo 53.8 % (+11.4pp), Kindrel 54.3 % (+8.1pp), Umbrel 48.4 % (-5.4pp). Fiara 47.3 % (-2.7pp) is inside. Report-only style finding: fire melee vs ranged trio gap 0.117 over 0.1.

Next: a flag-off control run at current main to separate baseline drift from the moth, then re-decide.

## Control (flag off, main a7c0937ee)

Ran `TTE_CPU_LOAD_WAIT=1 pnpm balance:compare --ruleset arcade --roster full` (1v1, 24 heroes) and `... --ruleset arcade --team-size 2` (2v2; `--roster full` is refused with team size 2, so the released roster) on main with the flag off, as shipped. Every hero shows +0.0pp against the committed baselines in both runs (1v1 stalemates 2 -> 2, 2v2 0 -> 0): the baselines are fresh and main carries no drift of its own.

So the moth-on drift is entirely the moth: Ouroth +10.6pp, Brazgor +14.2pp, Rokcore -7.4pp (1v1) and Abyssor -12.5pp, Curomo +11.4pp (2v2) have no flag-off component.

Verdict: moth causes the drift. NO-GO stands.
