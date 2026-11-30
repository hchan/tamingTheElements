---
status: done
added: 2026-11-27
---

# Merge: sim tool test branches

Five finished test-only branches for tools/sim and arcade AI pure helpers.

All branches are 1 commit ahead of main, test-only, none touch src/core, goldens or shared files (main.css, Hud.ts, action-bar.ts, arcade-hud.ts, pose-layer.ts, REPO-MAP.md).

| Branch | Sha | Queued | What | Duplicate |
|---|---|---|---|---|
| wt-gap-tools6 | 9d1b6ca6 | no (unqueued) | sim tools bucketOf, perMinute, formatDeltas | no |
| wt-gap-tools10 | d653b839 | yes | arcade-ai-v1 pure helpers (2 test files) | no |
| wt-gap-tools11 | 90c491ff | yes | fun-report raceWinRates/funBands, xpForLevel | no |
| wt-gap-tools12 | 1d46a2a4 | yes | reducePacing and median | no |
| wt-gap-tools20 | 7e999375 | yes | run-match pure helpers | no |

Next step: merge via merge:queue (tools6 needs queueing first).

Shipped: all five branches merged (ahead=0 on 2026-11-28).
