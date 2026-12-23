---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Diagnose which Archon-magic spell drops fiara

2v2 arcade scripted, 256 seeds at SIM 174: magic on vs off drops fiara 48.9 -> 43.8 (-5.1 pp, bar 5.0); the 1220 re-measure had -5.5. Candidate causes named in archon-magic-resource.md: Ember, Cleanse lock. Measure only (no sim code, no tuning): fiara-only pairings with one spell's cost/lock reverted per variant, append a "Fiara diagnosis" section to ideas/brainstorm/archon-magic-resource.md.

Outcome: cause is Ember's cost (2000 of a 3000 pool), not its lock; Ember cost 1000 / lock 750 brings fiara to -0.1 pp vs off. Table and proposed retune in ideas/brainstorm/archon-magic-resource.md (Fiara diagnosis).

## Progress (2026-12-23, magic-fiara-drop-diagnosis-1223: seed block 6000)

Measurement, not tuning (no code change). 2v2 arcade scripted, SIM at main 5c389cf829, fiara vs each of the 11 other races (`sim:match --a fiara --b <race> --ruleset arcade --team-size 2 --agents scripted --seed 6000 --seeds 256 --json`, sides swap on odd seeds), 2816 games per flag, no draws, via cpu-slot with `TTE_SIM_FLAGS=withMagic=1` and `withMagic=0`. A full `--tournament` at 256 seeds was not run (2 seeds took 34 s CPU, about 65 min CPU per flag); the fiara-only pairing form is the one the original diagnosis used.

- Fiara win rate: magic on 42.6%, magic off 49.2%.
- Delta -6.6 pp, 95% interval -9.2 to -4.0 (unpaired normal approximation, SE about 1.3 pp).
- Confirms the earlier blocks (-5.1, -5.5, -3.8 in other seed blocks): the drop is real, here past the 5.0 pp bar. Per-opponent delta (on minus off): rokcore -16.8, lavax -13.7, echo -12.5, ishimi -7.8, pax -7.0, morblass -6.6, sindarosa -3.5, wispera -2.7, curomo -2.0, treenoc -0.8, cyclonius +1.2.
- Caveat: absolute per-pairing rates are extreme (fiara 2% vs curomo, 90% vs cyclonius) next to the tournament's 49% average, so compare deltas only; raw JSON in the worktree `.scratch/magic-fiara-drop-diagnosis-1223/` (agg.cjs).
