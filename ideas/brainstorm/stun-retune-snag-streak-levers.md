---
status: idea
added: 2026-11-29
size: M
sim: yes
priority: medium
---
# Stun retune, remaining levers: Snag streak target 96

Levers 1 and 2 shipped (done idea, stun-retune branch). The Snag-with-stun streak target of 96 is still missed (longest game streak with a Snag root 124 normal / 118 hard). A Snag lands first, then a hit stuns the rooted fighter.

Levers 1, 3 (per-hit stun x 0.7) and 5 measured NO-GO, parked behind default-off flags (ideas/done/stun-retune-snag-streak-levers-3-5-slice.md, ideas/done/stun-retune-snag-streak-lever-3-slice.md). Shorter `SNAG_ROOT_TICKS` measured NO-GO too (ideas/done/stun-retune-snag-streak-lever-4-slice.md). Remaining: lever 4 (super stun), root ends on first hit, the `sim:match --tournament` lockShare, and the 2v2 life re-fit. Measure with `tools/sim/control-streaks.mts 24 120 1 --level=N`.
