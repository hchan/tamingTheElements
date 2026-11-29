---
status: done
added: 2026-11-15
sim: yes (Hard AI wall logic; goldens/balance) | size: small | blocked-by: none (owner deferred 3c)
---

# Hard AI corner release

WALL-3b only holds a gap on the x axis near side walls. Corners (x and y walls together) are not handled: a Hard AI can still pin a player in a corner. Plan 3c idea; the Q1 decision was not to ship 3c in this pass.

## Findings (2026-11-28, measurement, SIM_VERSION 122)

Throwaway harness (not committed): Arcade 1v1, team 0 = scripted level 3 (Normal), team 1 = scripted level 4 (Hard), level-5 XP, fighters fiara/sindarosa/rokcore/curomo in all 16 pairings x 3 seeds = 48 matches, 167,998 ticks total. Corner = team-0 box within 2 px of a side wall AND within 2 px of the top or bottom playfield edge (playfield x 0..1920, y 200..640) in the same tick.

- Measurement: team 0 was in a corner in 4 of 48 matches (8%); 77 corner ticks of 167,998 = 0.05% of all ticks; only one run lasted 1 s or more (66 ticks = 1.32 s, the max).
- So the corner pin is rare and short on this sample. The x-axis WALL-3b hold (wall-pin-probe) already bounds side-wall time; no corner hold was seen beyond about 1.3 s. Not measured: team-1 corners, 2v2/3v3, other levels, a larger seed count (a few hundred matches would tighten the 8% figure).
- Proposed rule sketch (3c, not built): when the foe box is within 48 px of a side wall and within 48 px of the top/bottom edge, a Hard AI treats the corner like the WALL-3b gap case: it backs off to keep a gap of at least 160 px (or steps out along the free axis) for at least 0.5 s after each hit instead of closing in.
- Sim/golden impact: it changes AI commands in src/core/agents, so it needs a SIM_VERSION bump, re-recorded Arcade goldens/baselines and balance:record (stated reason in the commit), and the single sim slot. Given 0.05% corner time the benefit looks small; recommend leaving it parked unless a wider sample (Hard vs Hard, 2v2) shows long pins.

Shipped: d91f31f4b Merge Merge hard corner pin findings (hard-corner-release)
