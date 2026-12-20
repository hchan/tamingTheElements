---
status: idea
added: 2026-12-20
sim: no
priority: medium
class: qa
---
# Magic re-measure after the Stoneskin retune, 2026-12-20

Follow-up of magic-retune-gale-lock-cyclonius-pax-1220 (Tasks 1 and 3 landed).

Measured 2026-12-20 (256 seeds, seed 5000, scripted vs scripted, magic off vs on): 1v1 passes (max shift 3.8 pp, pax); 2v2 failed with Gale lock 1750 and Stoneskin 2000/750: cyclonius -7.0, pax -6.4, curomo +4.5, rokcore +4.4 pp (bar 5.0 pp, noise about 1.7 pp).

Next: coordinator re-runs 2v2 off and on with Stoneskin 1000/1750 (about an hour of CPU each; `.scratch/magic/run.sh`) and compares with cmp2.cjs. GO if every hero is within 5.0 pp. Cyclonius is not covered by the Stoneskin change; if it is still over, open a cyclonius-specific retune (Gale cost or Cleanse lock) as its own idea.
