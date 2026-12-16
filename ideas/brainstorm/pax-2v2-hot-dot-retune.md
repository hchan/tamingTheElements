---
status: idea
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
