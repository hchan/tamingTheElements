---
status: idea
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
