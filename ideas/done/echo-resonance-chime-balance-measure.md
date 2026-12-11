---
status: done
priority: medium
added: 2026-12-10
---
# Echo Resonance Chime balance measurement

Goal: first balance pass for Echo's slot-3 trap with `RESONANCE_CHIME_ENABLED = true`, `ARCADE_AI_CHIME_ON = true` and `ARCADE_AI_CHIME_ESCAPE_ON = true` (parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md); method from [sindarosa-ash-maw-balance-measure](sindarosa-ash-maw-balance-measure.md) and [pax-tusks-2v2-64seed](pax-tusks-2v2-64seed.md)). Measurement only: no retune, no baseline re-record, no SIM bump. `git diff main -- src tools` is empty.

How: the flips were made in scratch copies of `src` and `tools` (`.scratch/v-off`, `v-on`, `v-noesc`, not committed), so the worktree source was never flipped (`arcade-chime.test.ts` was not run). Command per copy, from inside the copy: `tsx tools/sim/balance.ts --ruleset arcade --roster full --out X.json` (1v1, 24 heroes, 16 seeds, 4416 matches) and `tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --out X.json` (17664 matches). Variants: off (all three flags false), on (all three true), noesc (chime and chime AI on, escape AI off). The cpu-slot queue was 12 deep and timed out into a failing typecheck fallback, so the final runs used `TTE_CPU_SLOT_SKIP=1` on a loaded Mac (2v2 about 2.5 h each, 1v1 about 5 to 25 min).

Result (measurement, 2026-12-10): verdict NO-GO against the 5.0pp per-hero gate, in 1v1 and in 2v2. Echo is the mover and it is strong, not weak.
- Control: 1v1 flags off vs `arcade-full-baseline`: every hero +0.0pp, so the baseline is current. 2v2 flags off at 64 seeds is the control (the 8-seed baseline is noisy: Echo 52.2% there, 50.5% at 64 seeds).
- 1v1 on vs off (pp): Echo 48.4% -> 54.6% (+6.2, FAIL). Next largest: durrok -2.2, glimmaw -1.1, lavax +0.8, nykra -0.9. All other heroes within 1.0pp. Stalemates 2 -> 2, timeouts 0 -> 0. Melee vs ranged 44.5% -> 44.9%.
- 2v2 on vs off at 64 seeds: Echo 50.5% -> 56.5% (+6.0, FAIL) and Quarrak 50.9% -> 60.2% (+9.3, FAIL). Quarrak is Echo's fixed partner in this tool (`partnerOffsets`: `RELEASED_RACES` index + 12 gives echo/quarrak), so the Quarrak move is the Echo team's gain, not a separate Quarrak effect. Others: vortigal -2.3, zephra -1.9, treenoc -1.4, ouroth -1.1, pax -1.1, nykra -1.2; none beyond 2.3. Stalemates 0 -> 0, timeouts 0 -> 0. Melee vs ranged 51.4% -> 50.7%.
- Extra run, chime on with escape AI off: 1v1 Echo +8.7pp (57.1%), 2v2 Echo +7.3pp, Quarrak +9.9pp, one new 2v2 stalemate (0 -> 1), no timeouts. So the escape AI is worth about 2.5pp (1v1) and 1.3pp (2v2) of Echo's gain, not enough to pass the gate; it should stay on when the trap goes live.
- Reading: the chime lands 14 + 14 damage per trigger, and the data says that is too much for the AI-vs-AI game. Candidate retune (estimate, not run): lower the two ring damages or lengthen the 500-tick cooldown until Echo's 1v1 gain is under 5pp; the 2v2 move needs about the same cut. A cut to roughly 10 + 10 would reduce the trap's damage by 29% (arithmetic only, effect on win rate unmeasured).

Raw JSON reports were in the worktree `.scratch/` (not committed). Remaining: retune the chime (new brief, sim: yes), then re-measure with the same four commands; flip with SIM_VERSION bump and re-recorded goldens/baselines only after a GO. The 2v2 baseline should be re-recorded at 64 seeds in the same change.
