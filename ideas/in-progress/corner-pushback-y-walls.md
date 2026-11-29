---
status: in-progress
added: 2026-11-15
sim: yes (knockback/wall rules in src/core; goldens) | size: small | blocked-by: measure frequency of vertical knockback first
---

# Corner pushback on the top and bottom walls

WALL-2 corner pushback only handles the left and right walls (the pin the QA saw). Knockback into the top or bottom wall is still swallowed. Check whether vertical knockback occurs often enough (diagonal projectiles) to matter before adding it.

WALL-3 note: only x walls are handled by the gap rule and the view clamp; y walls and corners are untouched (Q12, Q1: no 3c).

## Measurement (2026-11-28, no sim edits)

Scratch probe (AI-vs-AI scripted, levels 2 and 4, fiara/sindarosa/rokcore/curomo all pairs, 4 seeds, 128 matches, 517,954 ticks, SIM_VERSION as of main). For each `hitConfirmed` the victim's fresh knockback travel (sum of decaying steps) was compared with the room to the wall on that axis. Arena h 440 px, character h 80 px (so little vertical room).

| measure | count | share of hits |
|---|---|---|
| hits | 6280 | 100% |
| hits with a vertical knockback component | 2794 | 44% |
| knockback swallowed by top/bottom wall | 1156 (60,011 px total, about 52 px each) | 18% |
| of those, no x swallow (WALL-2 would not fire) | 1032 | 16% |
| knockback swallowed by left/right wall (what WALL-2 handles) | 689 (39,262 px, about 57 px each) | 11% |

Answer to the open question: vertical knockback is common (diagonals and 8-way melee signs on a short, wide arena), and y swallowing is more frequent than x swallowing. Caveat: the first wall contact bounces the victim at half speed (`wallBounced`), so some of the swallowed travel comes back; the figures are upper bounds on the pin, not a measure of how long anyone is held. An attacker is not pinned by y walls the way x corners pin (the foe can step around vertically), so the gain is likely smaller than the 16% suggests.

## Ranked sim proposals (not built; sim change, SIM_VERSION bump, goldens and balance re-record)

1. Do nothing for pure-y swallow; extend only the *corner* case (swallow on both axes, i.e. a true corner). Smallest change, targets the actual pin. Needs a count of both-axis swallows first (probe: sx>0 and sy>0; not yet split out).
2. `cornerPushback` y axis with a lower share (CORNER_PUSH_PM_Y about 500) so the attacker lunges away from the top/bottom wall along dir8 up/down. Mirrors the x code (about 10 lines in `knockback.ts`), but the one-lunge-per-hit already uses the attacker's kb slot, so combining x and y needs a diagonal dir8.
3. Skip: do nothing, since the half-speed bounce already returns some travel and the foe can step around.

Recommendation: 1 then re-probe with a `--axis` split before any build. Related: `mvc-pushblock-corner-escape.md` (another builder; the guard-side escape, not duplicated here), `hard-corner-release.md`. Probe was a scratch script (`.scratch/corner-y/probe.ts`, not committed); fold it into `tools/sim/wall-pin-probe.ts` if a follow-up wants a pinned number.
