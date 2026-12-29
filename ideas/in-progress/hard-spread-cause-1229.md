---
status: in-progress
added: 2026-12-29
priority: high
sim: no
class: qa
---
# Why are the heroes so uneven on Hard?

## Problem

On SIM 192 the 1v1 Hard tournament runs 19.5 to 73.8 % with 17 of 24 heroes outside 40 to 60 % and melee against ranged at 75.1 %
(SIM 181: 8 outside, 51.5 %). Normal does not have this spread.
Numbers: [hard-and-full-baselines-sim192-1229](../done/hard-and-full-baselines-sim192-1229.md).

## Goal

Find the cause on the SIM 193 tree by changing one thing at a time, look at how the Hard computer uses the responsible rule, and
propose at most two fixes (computer side preferred, no hero stat change, no change to Normal). Report before committing any fix.

## Acceptance

The cause is named with measurements and seed counts, and each proposed fix is measured at the same seeds.

## Findings (2026-12-29, not yet decided)

Hard, 1v1, 24 heroes, SIM 193 (branch `hard-spread-193`), 8 seeds per row (2208 matches), stalemates and timeouts 0 in the rows checked
(as is, clinch strike off, both off).

| Tree | Outside 40-60 % | sd (points) | Melee vs ranged |
| --- | --- | --- | --- |
| as is | 18 | 16.5 | 73.6 % |
| both Run flags off | 16 | 17.0 | 75.1 % |
| `ARCADE_AI_CLINCH_STRIKE_ON` off | 10 | 11.8 | 62.2 % |
| `ARCADE_AI_WALL_REACH_ON` off | 17 | 13.5 | 69.3 % |
| both off | 6 | 9.7 | 51.9 % |
| both only while no live combo (`a.combo > 0` steps apart) | 18 | 17.1 | 74.9 % |

Cause: two computer rules that only Hard has, the clinch strike (SIM 189) and the wall reach (SIM 185). Run is not the cause, and its use
is about the same on Normal and Hard (1 seed per pair: 6.6 and 6.2 runs per hero and match). On Hard the clinch strike fires on 38 to 70
ticks per match for ten melee heroes and never for ten of the ranged ones (1 seed per pair).

Proposed, at most one of: (A) switch the clinch strike off (keeps the wall reach, a stand-still fix); (B) switch both off. Either needs a
SIM_VERSION bump and new Hard numbers. Not measured: how often the computer stands still without these rules, and Hard team fights.
