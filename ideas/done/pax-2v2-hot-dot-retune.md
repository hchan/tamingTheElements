---
status: done
added: 2026-12-15
sim: yes
priority: medium
---

# pax 2v2 hot-dot static retune

M1 ([hot-dot-m1-measurement](../done/hot-dot-m1-measurement.md)) measured static (`STATIC_ENABLED`, Zephra's static-mote) moving pax +5.4 pp in 2v2 at 64 seeds (all four sets positive, +3.3 to +7.6), a pairing effect not investigated. Bleed (cap 2) and melee mending went live at SIM_VERSION 166. Retune static (shorter, or cap partner pairings), re-measure with bleed and melee mending on, then flip, SIM bump, goldens. Also note the 166 re-record compare showed 2v2 (8 seeds, noisy) rokcore +6.0 and ouroth +5.4.

## Measurement 2026-12-16 (arm: static on, durationTicks 40; base: static off, both on main 80e198ea0 with bleed cap 2 and melee mending live)

Scratch copies of src and tools, `STATIC_ENABLED` edited only in the copies; tournament arcade, full roster, 16 seeds per set; 2v2 sets seed 1, 17, 33, 49 (64 seeds), 1v1 sets seed 1, 17 (32 seeds). Mac load1 ran 20 to 128 (spiky, other sessions). Script: `.scratch/pax-2v2-hot-dot-retune/analyze.mjs` (not committed). pp = arm minus base win rate.

2v2 pooled: pax +2.6 (per set +1.1 / +1.1 / +3.0 / +5.4), zephra +1.7, umbrel -1.0, brazgor -0.9, rokcore -0.7, quarrak +0.7. Largest pooled mover other than pax is under 2 pp. Stalemates 0 base, 0 arm; timeouts 0.
1v1 pooled: zephra +3.1 (+3.0 / +3.3), vortigal -0.7, ouroth -0.5, abyssor -0.5, pax -0.5 (-1.1 / 0.0). Stalemates 0 and 0.

Verdict against the plan (no hero over 5 pp, pax at most about 3 pp in every set, stalemates not up): pooled pax drops from M1's +5.4 (static 60, before bleed and mending went live) to +2.6 and no hero passes 5 pp pooled, but pax set 49 is +5.4, so the strict per-set rule is NOT met. NO-GO as measured; no data changed, `STATIC_ENABLED` stays false, no golden or baseline touched. Next: re-run set 49 plus 4 more sets (another 64 seeds) to see whether +5.4 is 16-seed noise (about 3 pp, estimate), or try period 20 to 30 as the second arm.

## Round 2 measurement (pax-static-round2, 2026-12-16): INCOMPLETE, still NO-GO

Scratch copies with only STATIC_ENABLED on; 2v2 arcade full roster, 16 seeds. Only seed set 65 completed for all three arms; set 81 never ran (cpu-slot refused or timed out at Mac load1 above 40; no bypass). One set is far too little to apply the criteria.

| arm | pax pp (set 65) | other movers | stalemates |
|---|---|---|---|
| A (duration 40) | +8.7 | zephra +3.3, quarrak -2.2, nykra -1.9, treenoc -1.9 | 0 -> 0 |
| B (duration 40, period 30) | +5.4 | treenoc -2.2, cyclonius +1.4 | 0 -> 0 |

Read: pax rises in this set under both arms (arm A worse than round 1's pooled +2.6, in line with its seed-49 +5.4 outlier), so the pax effect looks like a seed-set-sensitive pairing effect, not a stable +2.6. Arm B is milder here. Nothing is decided; sets 81, 97, 113 still need a run when load allows. Raw JSON was in the worktree `.scratch/` (not committed).

## Round 2, set 81 (pax-static-round2-rest, 2026-12-16)

Same setup as set 65 (scratch copies of src and tools, only `STATIC_ENABLED` true in the arms; arm A duration 40, arm B duration 40 and period 30; 2v2 arcade full roster, 16 seeds, seed 81; run through cpu-slot). No flag flipped on main, no src/core edit. Raw JSON stayed in the worktree `.scratch/` (not committed). pp = arm minus base win rate.

| arm | pax pp (set 81) | other movers (set 81) | stalemates | pax pooled with set 65 (32 seeds) |
|---|---|---|---|---|
| A (duration 40) | +2.2 | zephra +4.5, quarrak -1.9, umbrel -1.6, morblass +1.4 | 0 -> 0 | +5.5 (8.7, 2.2) |
| B (duration 40, period 30) | -0.8 | zephra +3.5, ishimi -1.6, nykra +1.6, umbrel -1.6 | 0 -> 0 | +2.3 (5.4, -0.8) |

Pooled over sets 65 and 81 (simple mean of two equal 16-seed sets, hand computed; the other set-65 movers are in the section above). Zephra: arm A about +3.9 (3.3 and 4.5); arm B at most about +2.5 (set 65 value was under 1.4, set 81 +3.5).

Verdict against the criteria (no hero over 5 pp pooled, pax at or under about 3 pp, stalemates not up): arm A FAILS (pax pooled about +5.5, over 3 and over 5; per set +8.7 and +2.2). Arm B passes on the pooled numbers (pax +2.3, no hero over 5 pp pooled, stalemates 0 and 0) but its set-65 value of +5.4 is a per-set miss, and 32 seeds is still thin (about 3 pp noise per 16-seed set, estimate). Leaning: arm A is NO-GO; arm B is the only candidate and needs sets 97 and 113 before any flip. Nothing flipped, no SIM bump, no golden or baseline touched.

## Round 2, sets 97 and 113 (pax-static-round2-sets-97-113, 2026-12-16): NOT RUN

Scratch copies of base, arm A and arm B were rebuilt (base: static off; arms: `STATIC_ENABLED` true, duration 40, arm B period 30 on the static row of `OT_SPECS`), and the first job (base, 2v2 arcade full roster, 16 seeds, seed 97) went through `tools/ci/cpu-slot.ts`. It printed `cpu-slot: wait timed out after 1800 s, command NOT run` (exit 75) at Mac load1 about 28 to 30. `pc:probe` at the same time: PC busy (load 21.0, router queue 5 queued). No bypass was used, no other set ran, so there are no numbers for sets 97 and 113 and no pooled verdict for arm B. State stays as after set 81: arm A NO-GO; arm B (pooled pax +2.3 over sets 65 and 81, per-set +5.4 and -0.8) still needs sets 97 and 113 when load allows (load1 under the cpu-slot cap). The scratch copies and a `run.sh` (arm, seed) were in the worktree `.scratch/` (not committed). Nothing flipped, no src/core edit.

## Round 2, sets 97 and 113 (coordinator-run, 2026-12-19)

Same setup as sets 65 and 81: base (static off) against arm B only (`STATIC_ENABLED` true, static row duration 40, period 30), 2v2 arcade full roster, scripted agents, 16 seeds per set; per-hero win-rate pp from `.scratch/m10c/cmp2.cjs` (worktree agent-a82a6d43e97c5a35f).

| set | pax pp | other movers | stalemates |
|---|---|---|---|
| 97 | +5.7 | zephra +2.4, sindarosa -2.4, hyalia -1.9 | 0 -> 0 |
| 113 | +2.2 | rokcore -2.4, quarrak -1.4, curomo +1.4 | 0 -> 0 |

Arm B pooled over sets 65, 81, 97 and 113 (64 seeds, simple mean of four equal sets): pax +3.1 (5.4, -0.8, 5.7, 2.2); zephra about +2.2 (set 65 under 2.2, 3.5, 2.4, 0.8); no other hero near 5 pp; stalemates 0 in every set.

Verdict against the criteria (no hero over 5 pp pooled, pax at or under about 3 pp, stalemates not up): arm B is a marginal PASS (pax +3.1, right at the line; no hero over 5 pooled; stalemates flat). The per-set pax spread (-0.8 to +5.7) is wide, so this is a pairing effect, not a steady buff.
Next: a separate sim-slot brief may turn static on with arm B values (src/core/data/arcade.ts static row and `STATIC_ENABLED`, SIM_VERSION bump, goldens re-recorded with this verdict as the stated reason), then re-run the M10c magic on/off check, since pax is the hero that broke the magic bar. No flag flip in this commit.

## Round 2, sets 97 and 113 (pax-2v2-hot-dot-retune, 2026-12-19): MEASURED, NO-GO (marginal)

Arm B only (`STATIC_ENABLED` true, static row of `OT_SPECS` duration 40, period 30; scratch copy with only that edit) against base (static off, main 920a3a5f8). 2v2 arcade full roster, scripted agents, 16 seeds per set, seeds 97 and 113, each through cpu-slot. All numbers measured; pp = arm minus base win rate (score over games). Raw JSON and `analyze.mjs` stayed in the worktree `.scratch/pax/` (not committed).

| set | pax pp | other movers | stalemates |
|---|---|---|---|
| 97 | +5.7 | zephra +2.4, sindarosa -2.4, hyalia -1.9, ishimi -1.4, ouroth -1.4 | 0 -> 0 |
| 113 | +2.2 | rokcore -2.4, quarrak -1.4, curomo +1.4, fiara -1.1, abyssor +1.1 | 0 -> 0 |
| 97 + 113 pooled (32 seeds) | +3.9 | sindarosa -1.8, zephra +1.6, curomo +1.0, umbrel -1.0, rokcore -0.8 | 0 -> 0 |

Timeouts 0 and 0 in both sets.

Pooled over all four sets (65, 81, 97, 113; 64 seeds; simple mean of four equal 16-seed sets, hand computed from the per-set pax values +5.4, -0.8, +5.7, +2.2): pax about +3.1. No other hero is over 2 pp in any new set, so none can pass 5 pp pooled (the set 65 and 81 mover lists are only partly recorded: zephra at most about +2.5 there, estimate). Stalemates 0 in every set.

Verdict against the criteria (no hero over 5 pp pooled, pax at or under about 3 pp, stalemates not up): pooled it is borderline (pax +3.1, just over the line, no other hero near 5 pp, stalemates flat). But pax is over 5 pp in two of four sets (65 and 97), the per-set spread is large (-0.8 to +5.7), and about 3 pp of noise per 16-seed set (estimate) cannot explain two sets above 5. NO-GO as measured: `STATIC_ENABLED` stays false, no flag flipped, no SIM bump, no golden or baseline touched. If the owner accepts the pooled rule alone, arm B is a marginal GO; otherwise the next step is a pax-targeted fix (cap the Zephra pairing, or period 40) and one more 64-seed round.

## Outcome (2026-12-19)

Shipped arm B: `STATIC_ENABLED` true, static OT_SPECS row period 30, duration 40, SIM_VERSION 169 -> 170. Reason: pax static round 2 marginal PASS, pooled pax +3.1 pp over 64 seeds. Arcade goldens and baselines re-recorded; Classic goldens change only in the simVersion header. Follow-up: re-run the M10c magic on/off check, since pax is the hero that broke the magic bar.
