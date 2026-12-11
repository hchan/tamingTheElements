---
status: done
priority: medium
added: 2026-12-11
---
# Morblass Rime Urchin 2v2 at 64 seeds

Goal: re-check the 8-seed 2v2 result from [morblass-rime-urchin-balance-measure](morblass-rime-urchin-balance-measure.md) (Morblass -2.2pp, with the 8-seed 2v2 baseline wobbling about 5pp by itself) at 64 seeds. Measurement only: no sim change, no flag flip, no retune; `git diff main -- src tests` is empty.

Method: two copies of the tree under the worktree `.scratch/on` and `.scratch/off`, differing only in the flags. ON has `RIME_URCHIN_ENABLED = true` (src/core/data/arcade-traps.ts:239) and `ARCADE_AI_URCHIN_ON = true` (src/core/agents/scripted-ai/arcade-urchin.ts:6); OFF has both false (the main default). In each: `tsx tools/ci/cpu-slot.ts -- tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --out <json>` (the `balance:compare` entry point; the flag is `--out`, not `--record`; the tool is single-threaded, so one worker per run, runs one at a time through cpu-slot). The first attempts were SIGTERMed or cancelled while queued behind other builders' slots and were rerun sequentially (about 65 min per run on a loaded Mac).

Result (measurements, 2026-12-11, 64 seeds, 17664 matches per run): verdict GO. Stalemates 0 and timeouts 0 in both runs. Every hero's ON minus OFF move is within 5pp; the largest is durrok +3.8pp.

Flag on minus flag off, pp (largest moves, then the rest in the note below):

| hero | OFF | ON | delta pp |
|---|---|---|---|
| durrok | 50.9 | 54.7 | +3.8 |
| hyalia | 49.7 | 48.4 | -1.3 |
| morblass | 48.3 | 49.4 | +1.1 |
| glimmaw | 47.8 | 46.8 | -1.0 |
| vortigal | 49.7 | 50.5 | +0.8 |
| lavax | 47.2 | 47.8 | +0.6 |
| sindarosa | 44.3 | 43.6 | -0.7 |
| umbrel | 53.3 | 52.6 | -0.7 |
| pax | 50.2 | 49.7 | -0.5 |

All other heroes move by 0.4pp or less (abyssor +0.2, brazgor 0.0, curomo -0.4, cyclonius -0.2, echo 0.0, fiara -0.2, ishimi -0.2, kindrel +0.1, nykra +0.2, ouroth -0.2, quarrak -0.2, rokcore -0.4, treenoc -0.2, wispera 0.0, zephra -0.4).

Notes:
- Morblass is +1.1pp at 64 seeds, not the -2.2pp seen at 8 seeds (that was baseline noise: Morblass is 50.0% in the 8-seed baseline, 48.3% at 64 seeds with the flags off). The urchin does not nerf Morblass.
- Durrok +3.8pp is the one move worth a glance (Durrok is a Water-side teammate pairing in the fixed 2v2 partner set; unverified cause). It is under the 5pp gate; no action taken.
- ON versus the 8-seed `arcade-2v2-baseline.json`: zephra +5.0pp (FAIL by 0.0 over the line) and quarrak -4.7, pax -4.6. OFF alone shows zephra +5.4pp against that baseline, so this is the noisy 8-seed baseline again (same finding as [pax-tusks-2v2-64seed](pax-tusks-2v2-64seed.md)), not the urchin.
- Style: melee mean 0.507 OFF vs 0.510 ON; report-only.
- Raw reports: worktree `.scratch/on.json` and `off.json` (not committed).

Verdict: GO against the 5pp gate for the 2v2 urchin measurement. Remaining for the flip is unchanged: flags on with SIM_VERSION bump, golden and baseline re-record (record the 2v2 baseline at 64 seeds with that reason). Parent: ../brainstorm/signature-slot3-morblass.md.
