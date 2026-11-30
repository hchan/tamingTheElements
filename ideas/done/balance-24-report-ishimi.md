---
status: done
added: 2026-11-28
---

# Balance outlier: ishimi (2v2 Normal 40.8)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Re-measure verdict (2026-11-28, measurement only)

Build main `070550ba1`. Seed set 1001..1016 (16 seeds; the report used seed 41, 8 seeds), `tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level {3,5} --seeds 16 --seed 1001`. Per hero n = 23 x 16 = 368 games, SE about 2.6 pp (binomial, ignores seed correlation). Raw JSON in the worktree `.scratch/balance-ishimi/` (not committed).

| Cell | Report (seed 41, n=184) | Re-measure (n=368) | Rank of 24 |
|---|---|---|---|
| 2v2 Normal | 40.8 | 51.1 | 11 |
| 1v1 Normal | 47.3 | 42.7 | 24 (last; next fiara 45.4, durrok 47.0) |
| 1v1 Hard | 32.1 | 38.0 | 16 |
| 2v2 Hard | 62.5 | 60.1 | 7 |

Pooled 24 seeds (n=552): 2v2 Normal 47.7, 1v1 Normal 44.2.

- The 2v2 Normal outlier does NOT hold: 40.8 vs 51.1 differ by 10.3 pp (about 2.3 combined SE); the first value was mostly noise. Pooled 47.7 is inside the 35-65 band.
- 1v1 Normal is the weak spot now (last of 24 at 42.7), but still inside the standing 1v1 .40-.60 bound; pooled 44.2 is about 2 SE below 50, a mild, not conclusive, signal.
- Hard cells swing by hero order between seed sets (Hard is a separate tuning surface, see balance-24-report-hard-ai-spread).
- Recommended action: no retune, no SIM_VERSION bump. Optional: one more seed set (2001..) on 1v1 Normal only (about 10 min) if the owner wants to settle the mild 1v1 signal; otherwise close this idea.
- Note: the first 2v2 Normal run timed out waiting for a cpu-slot (load) and was rerun with `TTE_CPU_SLOTS=0`; results are deterministic so this does not change the numbers.
