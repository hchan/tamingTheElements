---
status: done
added: 2026-12-01
---

# T8 A: split the history helpers out of nightly-push.ts

`tools/ci/nightly-push.ts` was 571 lines. The run-history helpers (`lastCleanRun`, `lastPushableRun`, `carriedOverRed`, `readImportsFrom`, `unrelatedRed`, `tonightNotRun`, `nightVerdict`) now live in `tools/ci/nightly-push-history.ts` and are re-exported from `nightly-push.ts` (nightly-e2e.ts, nightly-push-dry.ts and tests keep their imports). `secondChancePick(lines, tonightSha, git)` is the pure pick chain of `pushLastGreen` (kinds not-run, unrelated, last-green, carried, stale, none); `pushLastGreen` now calls it and only acts on the result. Git is the structural type `HistoryGit`, so there is no import cycle. No behaviour change; nightly-push.ts is now about 460 lines. Tests: tests/repo/nightly-push-history.test.ts (one per kind).
