---
status: in-progress
added: 2026-11-27
---

# QA r118 N1: AI pins the player at a wall, player gets stunned

From qa-r118-findings (medium). After about tick 100 the AI closes in and pins a player who only holds toward the foe at a wall; repeated STUN badges in most fire, water and air shots. Cyclonius and Curomo (vs Lavax) kite instead. Start spacing is wide (about 900 px apart in Tour stage 1, `tour-2.png`) with a long walk before contact.

Ideas to test (sim-affecting, so Opus plans first): closer opening spacing; a short wall-escape or back-off rule in the AI; check the stun window against a held direction. Balance and goldens are touched, so measure with `pnpm balance:compare` before recording anything.

## Findings (2026-11-28, SIM_VERSION 122; measurement, no src/core change)

`tools/sim/control-streaks.mts` now reports time at the wall ("at wall" = fighter box within `--wallpx`, default 40, of the playfield edge; the
band is an estimate, not the AI's own wall rule). Streaks are root or hit-stun runs of at least 120 wall ticks.

| setup | long streaks | wall ticks at wall / all | streaks >=50 % at wall | longest wall-time at wall |
|---|---|---|---|---|
| Normal round robin, 24 seeds | 1047 | 23 644 / 161 034 (14.7 %) | 150 (14 %) | 201 ticks |
| Hard round robin, 24 seeds | 1312 | 25 861 / 209 837 (12.3 %) | 160 (12 %) | 206 ticks |
| Easy round robin, 24 seeds | 4 | 0 / 514 | 0 | 0 |
| naive bot vs Normal, 4 seeds | 62 | 380 / 9 626 (3.9 %) | 3 | 153 ticks |
| naive bot vs Easy, 4 seeds | 2 | 0 / 250 | 0 | 0 |

- A wall pin is a minority of long control: 12-15 % of long-streak time at Normal/Hard, and only 3.9 % when the bot walks in. The naive bot is
  controlled mostly in open field, so the walk-in spacing (idea 1) is not the main driver; Snag-after-stun (see control-streak-8s-investigation)
  is: 20-33 % of long streaks include a Snag root.
- Easy never produces a wall pin in these runs. Any AI wall back-off would affect Normal/Hard only, and Hard-only AI changes are header-only
  goldens (v121 precedent). Not recommended before the control-budget slice is re-measured.

## Ranked sim-changing proposals (not built; each needs an Opus plan, balance:compare and a stated golden reason)

1. Re-measure after the control-budget slice (control-streak-8s-investigation) lands; Snag-after-stun, not walls, drives most long streaks. No sim change.
2. Normal/Hard AI wall back-off: when own box is in the wall band and the foe is closing, sidestep or jump out instead of holding. Targets the 12-15 % wall share; a Hard-only variant is a header-only golden (v121 precedent).
3. Stun-window check against a held direction: only if item 2 leaves visible pins; touches core combat, highest balance risk.
4. Closer opening spacing: lowest value (naive-bot wall share is 3.9 %, contact is mostly open field) and it changes every golden. Not recommended.

Status: measurement done; the remaining items are sim-changing and parked behind item 1.
