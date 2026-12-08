---
status: done
sim: no
size: S
added: 2026-11-30
---
# pool:check returns launchable for a merged idea

`pnpm pool:check ko-fx-shot-zoom-flake-baseline` (no --claim) returned 0 although commit 928a8f653 ("Merge Merge ko-fx-shot-zoom-flake-baseline (...)") merged it and its Progress had only a `DONE slice` line.

## Findings
- Cause: the plain path used doneReason only, which treats an implementing merge as not done while the idea file is still in brainstorm; mergedUnmoved was applied only on the --next path.
- Fix: new `slugDoneReason` (readyDoneReason plus shippedReason) used by the plain path; unit test in tests/repo/pool-check.test.ts.

## Progress
- DONE slice: slugDoneReason in tools/ci/pool-check.ts and test
