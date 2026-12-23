---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Measure Ember cost 1000 / lock 750 across the full roster

The fiara diagnosis (magic-fiara-drop-diagnosis-1223) found Ember's cost (2000 of a 3000 pool) causes fiara's -5.2 pp with magic on, and cost 1000 / lock 750 brings fiara to -0.1 pp. Only fiara's games were measured. Measure the full roster, Arcade 2v2 scripted, 64 seeds per pairing (4 sets of 16), magic on with Ember 1000/750 versus magic off. GO means no hero moves 5 pp or more. If a fire hero gains over 5 pp, also try cost 1000 / lock 1000 (2 arms at most). Measure only: a scratch wrapper mutates MAGIC_SPELLS, no src change lands.

## Measurement (2026-12-23, measured)

Full-roster Arcade 2v2 scripted tournament, SIM 175 (main 3663ead91), 4 sets of 16 seeds per pairing (seed bases 7000, 7100, 7200, 7300) = 64 seeds x 66 pairings, 704 games per hero. Arm A: magic on with Ember cost 1000 / lock 750 (scratch wrapper mutates `MAGIC_SPELLS`, no src change); baseline: `withMagic=0` with the same seeds. Win rate = score (draws half). Raw JSON and wrapper were kept in `.scratch/mem/` of the builder worktree only.

| hero | games | off win% | on win% (Ember 1000/750) | delta pp |
|---|---|---|---|---|
| treenoc | 704 | 66.6 | 66.9 | +0.3 |
| ishimi | 704 | 64.3 | 64.5 | +0.1 |
| cyclonius | 704 | 57.0 | 53.3 | -3.7 |
| echo | 704 | 52.6 | 53.6 | +1.0 |
| rokcore | 704 | 49.1 | 44.7 | -4.4 |
| curomo | 704 | 49.0 | 52.1 | +3.1 |
| sindarosa | 704 | 47.7 | 47.9 | +0.1 |
| fiara | 704 | 50.3 | 49.0 | -1.3 |
| morblass | 704 | 45.3 | 48.0 | +2.7 |
| pax | 704 | 45.5 | 41.3 | -4.1 |
| lavax | 704 | 34.9 | 39.3 | +4.4 |
| wispera | 704 | 37.6 | 39.3 | +1.7 |

Max |delta| 4.4 pp (rokcore -4.4); fire heroes: fiara -1.3, lavax +4.4 (not over 5, so the 1000/1000 arm was not run). Noise: about 2.7 pp standard error per hero delta at 704 games (estimate), so a hero near 4 to 5 pp is within noise of the bar.

Outcome: GO. No hero moves 5 pp or more with Ember cost 1000 / lock 750 (max rokcore -4.4, lavax +4.4, pax -4.1, cyclonius -3.7). Recommended values: Ember cost 1000, lock 750 in `MAGIC_SPELLS[Ember]` (`src/core/data/arcade-magic.ts`); the retune itself still needs a SIM_VERSION bump and Arcade goldens re-recorded. Caveat: rokcore, pax and cyclonius drops sit at 4 pp, so re-check them at 256 seeds after the retune lands.
