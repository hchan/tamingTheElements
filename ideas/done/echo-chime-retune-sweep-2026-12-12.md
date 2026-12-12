---
status: done
priority: medium
added: 2026-12-12
---
# Echo Resonance Chime retune sweep (measurement only)

Parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md). Follows [echo-resonance-chime-balance-measure](echo-resonance-chime-balance-measure.md) (NO-GO: Echo +6.2pp 1v1, +6.0pp 2v2, partner Quarrak +9.3pp). Measurement only: `git diff src/core` is empty, no baseline, golden or SIM change. Gate: 5.0pp per hero (docs/BALANCE.md).

Method: same as the earlier record. Scratch copies of `src` and `tools` (`.scratch/c1`, `c2`, `c3`, `off`, not committed) with `RESONANCE_CHIME_ENABLED`, `ARCADE_AI_CHIME_ON` and `ARCADE_AI_CHIME_ESCAPE_ON` all true in the candidates (all false in `off`). 1v1: `tsx tools/sim/balance.ts --ruleset arcade --roster full --out X.json` (24 heroes, 16 seeds, ~10.5 min each) against `arcade-full-baseline.json` (the earlier record showed flags-off equals that baseline). 2v2: `--ruleset arcade --team-size 2 --seeds-2v2 64` (17664 matches, 85 to 110 min). All through `tools/ci/cpu-slot.ts`.

Candidates (constants in `src/core/data/arcade-traps.ts`):
- c1: `CHIME_DAMAGE` (line 255) 14 -> 10, `CHIME_COOLDOWN_TICKS` (line 259) 500.
- c2: `CHIME_DAMAGE` 14, `CHIME_COOLDOWN_TICKS` 500 -> 700.
- c3: `CHIME_DAMAGE` 14 -> 10 and `CHIME_COOLDOWN_TICKS` 500 -> 700.

Results (measurement, 2026-12-12; delta in pp vs flags off):

| Setting | 1v1 Echo (16 seeds) | 1v1 verdict | 2v2 Echo (64 seeds) | 2v2 Quarrak (Echo's partner) | 2v2 verdict |
|---|---|---|---|---|---|
| old (14 dmg, 500 cd), earlier record | +6.2 | FAIL | +6.0 | +9.3 | FAIL |
| c1 dmg 10 | +4.3 (48.4 -> 52.7) | pass | not run | not run | dropped |
| c2 cd 700 | +4.6 (48.4 -> 53.0) | pass | not run | not run | dropped |
| c3 dmg 10 + cd 700 | +3.0 (48.4 -> 51.4) | pass | +1.4 (50.5 -> 51.9) | +5.0 (50.9 -> 55.9) | Echo pass, Quarrak AT the bar |

- All three 1v1 runs: `balance:compare` style report not failed; next largest mover durrok -1.6 to -2.4 (c1 -1.6, c2 -2.4, c3 -1.9); stalemates 2 -> 2, timeouts 0 -> 0.
- c3 2v2: stalemates 0 -> 0, timeouts 0 -> 0; all other heroes within 1.4pp; melee vs ranged 52.6% -> 50.9% in the report line. Quarrak is Echo's fixed partner in the tool, so its +5.0 is the Echo team's gain, and it sits exactly on the 5.0pp limit (3-decimal rounding; a 5.0 delta is not above the gate, but there is no headroom).

Verdict: best candidate is c3. GO on the 1v1 bar (+3.0) and on Echo in 2v2 (+1.4); marginal on the 2v2 partner (Quarrak +5.0, at the bar, not over). Treat as GO-with-no-margin: before flipping the flags, a further small step (for example `CHIME_DAMAGE` 9, or cooldown 800) could be measured to buy headroom on Quarrak, or accept it.

Dropped (to shorten the run, coordinator decision): 2v2 for c1 and c2. 1v1 already showed c3 as the clear winner (smallest Echo gain by 1.3 to 1.6pp over the single-knob settings), so only c3 was run in 2v2. 1v1 on the old values was not re-run (the earlier record covers it: +6.2). 1v1 at 16 seeds is noisy (about 1 to 2pp); the 2v2 64-seed numbers are the firmer ones.

Still to do after a flag flip decision: SIM_VERSION bump, re-recorded goldens and baselines (2v2 baseline at 64 seeds) with a stated reason, view painter, Help text.
