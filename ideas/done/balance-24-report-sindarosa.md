---
status: done
added: 2026-11-28
---

# Balance outlier: sindarosa (2v2 Normal 44.6; 1v1 Hard 21.7)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Verdict (re-measure, 2026-11-28; measurement, not estimate)

Method: sindarosa vs each of the other 23 heroes (`--roster full`, arcade, `runPairing`, the same code path and options as the tournament; scripted agents; sides swapped on odd seeds), 16 seeds per pairing from base seed 97 (report used 41; the seed streams differ), so n = 368 games per cell. Build: main `a2377e665`, SIM_VERSION 123 (report: 122). Script: `.scratch/balance-24-report-sindarosa/run.ts` (not committed). Draws count half; SE = sqrt(p(1-p)/n).

| Mode | Report (n=184, seed 41) | Re-measure (n=368, seed 97) | SE |
|---|---|---|---|
| 1v1 Normal | 51.6 | 52.3 (192 W, 1 D) | 2.6 pp |
| 2v2 Normal | 44.6 | 49.5 (182 W, 0 D) | 2.6 pp |
| 1v1 Hard | 21.7 | 22.8 (84 W) | 2.2 pp |
| 2v2 Hard | 31.5 | 32.1 (118 W) | 2.4 pp |

- Normal: the 2v2 outlier does not hold (44.6 was a noise low; now 49.5, inside 45-55). 1v1 Normal is on 50 as before.
- Hard: the low result reproduces (1v1 22.8, 2v2 32.1, both within 1 SE of the report), but Hard is a wide tuning surface for nearly all heroes (23 of 24 outside 45-55 in 1v1 Hard), so it is a Hard-AI spread problem, not a sindarosa one (see balance-24-report-hard-ai-spread).
- Recommended action: no sindarosa retune; no SIM_VERSION bump or golden/baseline re-record. Close the Normal outlier as noise; fold the Hard result into the hard-ai-spread idea.
- Caveat: SIM_VERSION moved 122 -> 123 between the report and this run, so the comparison is not strictly like for like; it agrees anyway.

Shipped: 5cf23a455 Merge Sindarosa balance re-measure verdict (balance-24-report-sindarosa)
