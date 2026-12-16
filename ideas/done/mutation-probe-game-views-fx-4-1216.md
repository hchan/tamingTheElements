---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of views helper tests (round 4)

One hand mutation per run (sed, reverted by `git checkout -- <file>`), sibling test only. 4 modules probed: opaque-span, foe-facing,
turn-flip, tag-entry (none covered by an earlier probe). 9 survivors were non-equivalent and are now killed by
src/game/views/views-4-mutation-probes.test.ts: alpha-min boundary, empty recorded span, equal-distance foe tie, dir 7 on the east half,
both tag-in wall boundaries, same-x foe tie, `from === to` guard, negative-team skip. Equivalent survivors left alone: turn-flip
`ageMs < half` and `>= TURN_FLIP_MS` (the scale is identical at the boundary). No real bugs found.
