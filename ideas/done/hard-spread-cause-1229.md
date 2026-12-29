---
status: done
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

## Outcome (2026-12-29)

Cause found, both candidate fixes measured and rejected, spread accepted for this year. No constant was flipped. Follow-up for the heroes that are
weaker on Hard than on Normal: [hard-weaker-than-normal-1229](../in-progress/hard-weaker-than-normal-1229.md).

## Findings (2026-12-29)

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

## Decision (2026-12-29): neither option ships

Rule given: ship B (both off) if standing still stays inside the SIM 185 bar and Hard's win rate over Normal drops no more than 5 points
from as is; else ship A (clinch strike off) if its win rate meets the same condition; else stop. Both fail, so no constant is flipped.

Strength: Hard against Normal, the same hero on both sides, 24 heroes, 8 seeds, sides swapped (384 matches a row). Control of the harness,
Normal against Normal: 47.4 %.

| Tree | Hard wins | Change | Lowest hero (16 matches) |
| --- | --- | --- | --- |
| as is | 70.1 % | | lavax 13 % |
| A: clinch strike off | 59.0 % | -11.1 | lavax 13 % |
| B: both off | 60.4 % | -9.7 | lavax 13 % |

Standing still on Hard. Bar (`arcade-stand-still.test.ts`): against a cornered standing foe the longest push is under 200 ticks and the hero
lands over 10 hits; three cases at match seeds 1 to 8. Sweep: 24 heroes, 8 seeds (two a stage), foes computer, standing, behind each rock and
cornered, 960 matches of 2500 ticks, 1v1; shares are of the ticks the hero could act.

| Tree | Bar | Idle | Idle 3 s or more | Stuck pressing 3 s or more | Most idle hero | Most stuck hero |
| --- | --- | --- | --- | --- | --- | --- |
| as is | 24/24 | 17.7 % | 5.3 % | 1.6 % | pax 65.4 % | abyssor 14.5 % |
| A: clinch strike off | 22/24 (test seeds 3/3) | 16.3 % | 4.8 % | 2.4 % | pax 62.5 % | abyssor 15.9 % |
| B: both off | 0/24 | 17.4 % | 6.9 % | 9.8 % | pax 67.8 % | brazgor 44.5 % |

The two A misses are brazgor against quarrak at seeds 4 and 6 (push 64, 7 and 8 hits). Without the wall reach (B) the standing-still fault
returns: pushes of 850 to 1769 ticks. So the wall reach must stay, and switching the clinch strike off costs most of a Hard computer's edge
over Normal for the sake of the hero spread. Separately, as is, Hard lavax, echo and zephra beat their Normal selves under 40 % of the time.
The Hard baseline is not re-recorded.
