---
status: done
added: 2026-12-22
priority: low
class: process
---
# Watch the nightly load flakes

Eight e2e specs (arcade, arcade-defence, arcade-pan, arcade-tag, arcade-trap, pause-menu, perf) failed on nightly 12ca251 only because builder short runs overlapped the full run. Stress runs (`e2e:flake --repeat 20`) passed everywhere, see [e2e-load-flakes-stress-1221](../done/e2e-load-flakes-stress-1221.md). They stay open P2 entries in `tools/ci/known-red.json`, linked here.

Done when: the specs stay green for 5 more nightly runs (close the known-red entries), or one fails again on an idle PC, in which case fix it for real.

## Progress

2026-12-23 count (source: `e2e:runs --n 10 --json` and `.git/tte-gate/nightly-history.jsonl`, important tier, all on the PC). Completed full runs after 12ca251: five, but only two are nightly slots (e11fccc 12-22 06:00, 52f2ba7 12-23 07:15 retry); fed2406 (12-22 13:46), 70721eb (12-22 14:49) and 4607d32 (12-23 00:58) were on-demand runs.

Per spec, of those 5 runs: clean pass / passed on retry (flaky) / failed.

| spec | clean | flaky | failed |
| --- | --- | --- | --- |
| arcade | 4 | 1 (70721eb, touch-buttons test) | 0 |
| arcade-defence | 1 | 3 (e11fccc, fed2406, 70721eb; guard-break test) | 1 (4607d32, guard-break test, overlapped by GPU A/B and builder runs, not an idle PC) |
| arcade-pan | 2 | 3 (e11fccc, 70721eb, 4607d32) | 0 |
| arcade-tag | 3 | 2 (fed2406, 4607d32) | 0 |
| arcade-trap | 5 | 0 | 0 |
| pause-menu | 5 | 0 | 0 |
| perf | 5 | 0 | 0 |

Counting only nightly slots, every spec has 2 runs, under the 5 needed. No spec failed on an idle PC, so nothing to fix yet. All entries stay open; re-count after 3 more nightly slots.

## Progress 2026-12-23 (evening recount)

Source: `.git/tte-gate/nightly-history.jsonl` (completed full runs since 2026-12-22, important tier, all PC). Six runs; only e11fccc (12-22 06:00) and 52f2ba7 (12-23 07:15 retry) are nightly slots, the rest on-demand. C clean, F flaky (passed on retry), X failed.

| run | arcade | arcade-defence | arcade-pan | arcade-tag | arcade-trap | pause-menu | perf |
| --- | --- | --- | --- | --- | --- | --- | --- |
| e11fccc 12-22 06:18 (nightly) | C | F | F | C | C | C | C |
| fed2406 12-22 14:04 | C | F | C | F | C | C | C |
| 70721eb 12-22 15:09 | F | F | F | C | C | C | C |
| 4607d32 12-23 01:38 | C | X | F | F | C | C | C |
| 52f2ba7 12-23 07:48 (nightly) | C | C | C | C | C | C | C |
| 1692962 12-23 15:08 | F | F | X | C | C | C | C |

Totals (6 runs), clean/flaky/failed: arcade 4/2/0, arcade-defence 1/4/1, arcade-pan 1/4/1, arcade-tag 4/2/0, arcade-trap 6/0/0, pause-menu 6/0/0, perf 6/0/0.

Newest run 1692962 failed arcade-pan (KO camera punch test). Idle-PC check: `pnpm e2e -- tests/e2e/arcade-pan.spec.ts tests/e2e/arcade-defence.spec.ts --repeat-each 3` on the PC (queue 0, load 0.5): 26 passed, 1 flaky (arcade-pan KO punch, passed on retry #1; first try 47.4 s). So arcade-pan flakes on an idle PC; it is not only load. Close criterion not met. Kept open; arcade-trap, pause-menu and perf are 6 of 6 clean. Follow-ups: [arcade-pan-ko-punch-flake-1223](../done/arcade-pan-ko-punch-flake-1223.md), [arcade-defence-guard-break-flake-1223](../done/arcade-defence-guard-break-flake-1223.md).

## Progress 2026-12-23 (records retired)

arcade-trap and perf were clean in all 6 completed important runs (e11fccc..1692962), so their known-red records are closed (`status: fixed`, closedBy 1692962). arcade-defence stays open (flaky 4, failed 1 of 6) but no longer counts toward the important set (redMaxSec 0, see nightly-set-drop-p2-known-red-1223); it runs in the weekly rest run.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

The two follow-ups named above are done on main: the arcade-pan KO punch flake fix (f6fb5b628, arcade-pan-ko-punch-flake-1223) and the guard-break 20x stress (fabac058a, arcade-defence-guard-break-flake-1223; guard-break was also fixed earlier in c6511461b). The arcade-pan/arcade-defence counts above predate those fixes. Real next slice: recount only from nightly slots after f6fb5b628 (arcade-pan, arcade-defence, arcade-tag, arcade) and close their known-red entries when 5 slots are clean; no builder work until those nightly runs exist.

## Progress 2026-12-24 (arcade 8-way aim flake: is it fixed?)

Nightly full run `raw-20261224-060014-full-d14efa` (cc8b603, 3 workers) had the 8-way aim test flaky (failed, then passed on retry). The failing line was the second arrow read, "the aim turns back east to the foe": the arrow still showed -45 for the whole 10 s poll after the step, although the first read (north-east) had passed. f612afa46 then changed only that test in this spec: `stepDrawn` waits for two drawn frames after each step before reading.

Repeat runs on the PC short lane, this test only, retries off:

| run | test form | result | PC load1 avg |
| --- | --- | --- | --- |
| `raw-20261224-151151-short-f89dc1` | current (main e679c69) | 20 of 20 passed | 14.6 |
| `raw-20261224-151936-short-f8bc5a` | old (as at cc8b603) | 20 of 20 passed | 13.9 |
| `raw-20261224-152450-short-3e34d3` | old, animation frames delayed 12 s from before the second step | 0 of 3 passed, same error and -45 as the nightly | 5.6 |
| same run | current, same delay | 3 of 3 passed | 5.6 |

The delayed runs used a throwaway test (not committed) that replaces `window.requestAnimationFrame` after the first read, so the game and `frames(page)` both get their frames late.

Conclusion: the flake did **not** reproduce under plain repetition, so it is **not proven fixed**. Proven: if no frame reaches the page for more than 10 s after the step, the old form fails exactly as the nightly did and the current form does not. Suspected, not proven: that this is what happened on the nightly. Why frames stopped is unknown (load from 3 workers on software WebGL is a guess). The current form would not help if the game loop stopped while the page's own frames kept coming. No game bug found: `src/game/fx/aim-view.ts` redraws the arrow from the sim on every scene `postupdate`. The 20-repeat runs used the short lane, not the nightly's 3 workers. Kept open; close criterion not met. If this test goes red again, first check whether the game loop was still stepping.

2026-12-24 (tutorial-e2e-boot-budget-1224): the tutorial leave test (three arena boots, timeout at 3 workers) is three tests again, and tour-stage-fits-viewport now waits for its two lazy stylesheets before measuring; see [the idea](../done/tutorial-e2e-boot-budget-1224.md).

## Outcome

Closed 2026-12-27. Clean completed full runs in a row up to b690fe9 (`.git/tte-gate/nightly-history.jsonl`; on-demand full runs count, because they run the same set on the same PC): arcade-pan KO punch 13, arcade-tag 2v2 15, arcade menu fight 8, arcade 8-way aim 11, pause-menu Restart 19. arcade-trap and perf were closed on 2026-12-23.

arcade-defence is not in the daily full run, so its absence from the failures proved nothing. It was run directly instead: `--repeat-each 10 --retries 0`, 50 of 50 passed with PC load average 14 (raw-20261227-072536-short-6b97f7).

Real fixes on the way: the KO punch and guard-break specs (2026-12-23). The rest were load failures from 2026-12-21, when short runs overlapped the full run. The 8-way aim cause was never reproduced; if it returns, open a new record.

Rule for the next count: count a run as clean only for specs that the run really executed.
