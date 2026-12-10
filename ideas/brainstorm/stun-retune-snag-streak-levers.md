---
status: idea
added: 2026-11-29
size: M
sim: yes
priority: medium
---
# Stun retune, remaining levers: Snag streak target 96

Levers 1 and 2 shipped (done idea, stun-retune branch). The Snag-with-stun streak target of 96 is still missed (longest game streak with a Snag root 124 normal / 118 hard). A Snag lands first, then a hit stuns the rooted fighter.

Levers 1, 3 (per-hit stun x 0.7) and 5 measured NO-GO, parked behind default-off flags (ideas/done/stun-retune-snag-streak-levers-3-5-slice.md, ideas/done/stun-retune-snag-streak-lever-3-slice.md). Remaining: lever 4 (super stun), a shorter `SNAG_ROOT_TICKS` / root ends on first hit, and the 2v2 life re-fit. lockShare 1v1 measured (ideas/done/stun-lockshare-measure-slice.md): 0.1781, no stated target; 2v2 and Normal/Hard tournament lockShare still unmeasured. Measure with `tools/sim/control-streaks.mts 24 120 1 --level=N`.
