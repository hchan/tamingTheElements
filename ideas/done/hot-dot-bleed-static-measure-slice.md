---
status: done
priority: medium
added: 2026-12-10
---
# Measure bleed and static flag-on balance

Measurement only: flip BLEED_ENABLED / STATIC_ENABLED locally, balance:compare arcade 1v1 full roster and 2v2.
Measurement (hot-dot-bleed-static-measure-slice, 2026-12-10, measurement not estimate): balance:compare arcade, Normal AI (aiLevel 3, the tournament default), 1v1 `--roster full` (24 heroes, 16 seeds) and `--team-size 2` (8 seeds). The tournament never sets withOverTime, so it was forced on locally (reverted) for all three runs: control (withOverTime only), +BLEED_ENABLED, +STATIC_ENABLED. Deltas below are vs the control, which isolates the flag. The control itself already moves the committed baseline (1v1 lavax +10.1pp, ouroth +7.4pp, sindarosa +5.4pp; 2v2 glimmaw +15.7pp, lavax +9.3pp, quarrak -8.7pp), so burning/venom riders are the larger balance question and 2v2 (8 seeds) is noisy.
- Bleed (rock-pellet): 1v1 rokcore +7.3pp (44.6% to 51.9%), every other hero within 1.1pp of control; treenoc falls to 39.1% (below 40%; control 40.2%); range 39.1-64.9%, outside 40-60: abyssor, lavax, ouroth, treenoc, wispera (control: abyssor, lavax, ouroth). 2v2 max move vs control 2.2pp, all heroes 42.4-59.2%. Verdict NO-GO (1v1 not all 24 in 40-60%, rokcore +7.3pp).
- Static (static-mote): 1v1 zephra +3.0pp, every other hero within 1.1pp; no new hero outside 40-60 beyond the control's three. 2v2 zephra +13.6pp (44.6% to 58.2%) and pax +10.9pp (50.5% to 61.4%), pax outside 40-60; with 8 seeds this is partly noise, but it exceeds 5.0pp. Verdict NO-GO on 2v2 (1v1 alone would be GO). Re-measure 2v2 with more seeds before retuning.
- Both flags stay default false. No retune done.
