---
status: done
priority: high
added: 2026-12-23
sim: no
size: M
blocked-by: magic-live-switch-1224
---

# magic-measure-golive-1224

Goal: coordinator runs magic on vs off in 1v1 and 2v2 with --roster released on current main (older GO runs predate SIM 177 and cover 12 heroes)

Files: ideas/ note only

Test: none (measurement)

Acceptance: no hero beyond 5.0 pp, otherwise NO-GO

## Outcome

GO, 2026-12-25. Magic on vs off (`withMagic`) with the SIM 180 rules, 24 released heroes, measured on the PC at `edcce1c38` (still labelled 179; same sim code): 64 seeds per base,
seed bases 1 and 5000, 17,664 matches per report. Rule set before the repeats: a move over 3.5 pp needs the second base, both are averaged,
and no hero may average over 5.0 pp.

| Mode | Base 1 largest | Base 5000 largest | Largest averages |
| --- | --- | --- | --- |
| 2v2 | Pax -5.1 | Lavax +5.2 | Lavax +3.7, Umbrel -3.2, Curomo +3.0, Treenoc -2.7 |
| 1v1 | Ouroth +3.6 | Ouroth +2.3 | Ouroth +3.0, Durrok -2.6, Fiara +2.3, Treenoc -2.0 |

In 2v2 each base on its own had one hero just over 5.0 (a different one each time); only the average passes. Stalemates did not rise.
Costs and regen stay as they are in `src/core/data/arcade-magic.ts`.

Not measured: 3v3, and real players (these are AI fights).
