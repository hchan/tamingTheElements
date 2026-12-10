---
status: done
priority: low
added: 2026-12-10
---
# Treenoc Gnarlroot kite AI balance measurement

Goal: measure Arcade balance with both `GNARLROOT_ENABLED` and `ARCADE_AI_GNARL_ON` flipped on (local flip, reverted; `git diff HEAD -- src` empty). Measurement only: no retune, no baseline re-record, no SIM bump. Follows [treenoc-gnarl-balance-measure](treenoc-gnarl-balance-measure.md), which left the kite logic unmeasured.

Result (measurement, 2026-12-10): verdict GO for 1v1 (measured); 2v2 NOT measured (64-seed runs did not finish, see below), so the overall verdict is a conditional GO on 1v1 evidence only.
- Arcade 1v1 full roster (24 heroes, 16 seeds) vs arcade-full-baseline, both flags on: compare exit 0, no hero beyond 5.0pp, no hero over 1.3pp. Moves: sindarosa -1.3, echo -1.1, ishimi +1.1, pax +1.1, cyclonius -0.8, fiara +0.8, nykra +0.8, rokcore -0.8, hyalia -0.6, brazgor -0.5, glimmaw +0.5, lavax +0.5; others 0.3 or less. Treenoc 41.3 -> 41.6 (+0.3pp). Stalemates 2 -> 2, timeouts 0 -> 0.
- Comparison with the AI-off note: Treenoc was +2.7pp 1v1 (41.3 -> 44.0) and +2.9pp 2v2 with the general trap AI only. With the kite on, 1v1 Treenoc is only +0.3pp: the kite does not add win rate in 1v1 (it may even cost, the difference is within 16-seed noise, estimate). Treenoc stays near the bottom (41.6%) with the other low heroes (wispera, abyssor 42.4).
- Arcade 2v2 at 64 seeds, flag-on vs flag-off in the same tree: NOT run to completion. Both runs (about 17664 matches each, via a .scratch copy of tools/sim/balance.ts with a SEEDS env, since balance.ts has no seed option and no merged `--seeds` was found) were still running when the coordinator asked to finish, and were killed. No 2v2 numbers, no 2v2 stalemate or timeout counts. The AI-off figures for reference: Treenoc +2.9pp, stalemates 1 vs 0 of 17664.
- Style finding unchanged (report only).

Gaps left: the 64-seed 2v2 on/off pair (rerun with flags on and off, same tree, SEEDS=64, then compare via --baseline); whether the kite is worth enabling given it adds about nothing in 1v1.
Parent: [signature-slot3-treenoc](../brainstorm/signature-slot3-treenoc.md).
