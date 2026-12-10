---
status: done
added: 2026-11-29
size: M
sim: yes
priority: medium
---
# Stun retune, remaining levers: Snag streak target 96

Levers 1 and 2 shipped (done idea, stun-retune branch). The Snag-with-stun streak target of 96 is still missed (longest game streak with a Snag root 124 normal / 118 hard). A Snag lands first, then a hit stuns the rooted fighter.

Levers 1, 3 (per-hit stun x 0.7) and 5 measured NO-GO, parked behind default-off flags (ideas/done/stun-retune-snag-streak-levers-3-5-slice.md, ideas/done/stun-retune-snag-streak-lever-3-slice.md). Shorter `SNAG_ROOT_TICKS` measured NO-GO too (ideas/done/stun-retune-snag-streak-lever-4-slice.md). Super stun x 0.7 (lever 7) measured NO-GO, parked behind SHORT_SUPER_STUN_ENABLED (ideas/done/stun-retune-snag-streak-lever-7-slice.md): longest Snag streak 124 (level 3, main 119) and 118 (level 5, main 110), worse not better; balance runs skipped. Root ends on first hit (lever 6) measured NO-GO too, parked behind `SNAG_ROOT_BREAKS_ON_HIT_ENABLED` (ideas/done/stun-retune-snag-streak-lever-6-slice.md): longest Snag streak 120 Normal (main 119) / 110 Hard (main 110), target 96 missed. Shipped: the 2v2 life re-fit (ideas/done/arcade-2v2-life-refit-after-stun-v124.md). Nothing remaining; the 96 streak target stays missed, every lever measured NO-GO. lockShare measured (ideas/done/stun-lockshare-measure-slice.md, ideas/done/stun-lockshare-2v2-hard-measure-slice.md; no stated target): 1v1 Normal 0.1781, 1v1 Hard 0.1245, 2v2 Normal 0.1038, 2v2 Hard 0.0833. Measure with `tools/sim/control-streaks.mts 24 120 1 --level=N`.
