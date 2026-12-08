---
status: idea
added: 2026-11-29
size: M
sim: yes
priority: medium
---
# Stun retune, remaining levers: Snag streak target 96

Levers 1 and 2 shipped (done idea, stun-retune branch). The Snag-with-stun streak target of 96 is still missed (longest game streak with a Snag root 124 normal / 118 hard). A Snag lands first, then a hit stuns the rooted fighter.

Next lever: count root ticks into `comboStunTotal`; then levers 3 to 5 from the done idea's progress note. Measure with `tools/sim/control-streaks.mts 24 120 0` and the `sim:match --tournament` lockShare, which was not run. Sim slot: one at a time; do after the 2v2 life re-fit or in the same slice.
