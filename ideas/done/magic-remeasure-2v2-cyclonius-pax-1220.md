---
status: done
added: 2026-12-20
sim: no
priority: medium
class: qa
---
# Magic re-measure after the Stoneskin retune, 2026-12-20

Follow-up of magic-retune-gale-lock-cyclonius-pax-1220 (Tasks 1 and 3 landed).

Measured 2026-12-20 (256 seeds, seed 5000, scripted vs scripted, magic off vs on): 1v1 passes (max shift 3.8 pp, pax); 2v2 failed with Gale lock 1750 and Stoneskin 2000/750: cyclonius -7.0, pax -6.4, curomo +4.5, rokcore +4.4 pp (bar 5.0 pp, noise about 1.7 pp).

Next: coordinator re-runs 2v2 off and on with Stoneskin 1000/1750 (about an hour of CPU each; `.scratch/magic/run.sh`) and compares with cmp2.cjs. GO if every hero is within 5.0 pp. Cyclonius is not covered by the Stoneskin change; if it is still over, open a cyclonius-specific retune (Gale cost or Cleanse lock) as its own idea.

## Outcome (open, not met)

Measurement 2026-12-20 (256 seeds, seed 5000, scripted vs scripted, 2v2 arcade, Stoneskin 1000/1750, Gale lock 1750, build after the morblass/sindarosa fix; magic off vs on; per-race win-rate shift in pp, noise about 1.7 pp): treenoc +2.3, ishimi +0.6, echo +2.6, cyclonius -1.2, rokcore +4.3, curomo +1.6, morblass +1.0, pax -2.3, sindarosa -2.8, fiara -5.5, wispera -2.0, lavax +1.4. Max 5.5 pp (fiara) against the 5.0 bar: NOT GO. Cyclonius and pax are now fixed (-1.2, -2.3). Next: a fiara-specific look (magic-on 2v2 loss of 5.5 pp, only 0.5 over the bar and about 3 noise-widths from zero is not certain; a second seed block would confirm) before any retune; rokcore +4.3 is close to the bar.
