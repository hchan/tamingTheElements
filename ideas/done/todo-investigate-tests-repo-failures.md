---
status: done
added: 2026-11-27
---

# Investigate tests/repo failures

Goal: the idea-tests9 builder saw 4 failed files and 7 failed tests of 4196 in a full tests/repo run; cause unchecked.
Next step: run pnpm vitest run tests/repo on main, list failures, classify flaky, known-red or real, fix or record.
Files: tests/repo. Size S. Sim-blocked: no. Shared files: tests/known-red.json (if recorded).

## Findings (2026-11-27, main at e3821382 / worktree wt-idea-h9)

`corepack pnpm exec vitest run --project repo`: 6 files failed, 17 tests failed of 4302 (146 s). Each cause checked:

| File | Failing tests | Cause | Fix size | Status |
|---|---|---|---|---|
| tests/repo/ideas-queue.test.ts | 9 | Ideas-queue status/folder and epic links (another agent fixes) | n/a | ignored per owner |
| tests/repo/hook-hardening.test.ts | 3 (builder types "", hero-artist, wp-implementer) | Commit 8f5272a9 changed the SubagentStop nudge text to "REFILL NOW, this same turn"; test still expects "An agent just finished" | trivial (test string) | fixed in wt-idea-h9 |
| tests/repo/stop-agent-pool-hook.test.ts | 1 | Commit 92603bae raised the pool default target 5 to 10; test still expects default 5 | trivial (test names count and title) | fixed in wt-idea-h9 |
| tests/repo/roster24-approval-records.test.ts | 2 | Durrok and Hyalia idea files moved from ideas/in-progress to ideas/done; test still reads in-progress (ENOENT) | trivial (test path) | fixed in wt-idea-h9 |
| tests/repo/known-red.test.ts | 1 | tools/ci/known-red.json entry for tests/e2e/status-ring.spec.ts (status "open") points at ideas/brainstorm/status-ring-reduced-motion-tide-flaky.md, which is now ideas/done/. Shared data file, so not edited here | small: owner or coordinator decides, either repoint the idea path or mark the entry fixed | open, recorded |
| tests/repo/file-size.test.ts | 1 | src/game/app/online-quick.ts is 563 lines (cap 500, no grandfather entry); commit fff2d790 split the quick-match screen but did not get under the cap | medium: split one more module out of online-quick.ts | open, recorded |

Real product regressions: none found. The 8 non-ideas-queue failures are stale test expectations after recent owner decisions (hook wording, pool target 10, idea moves) plus one file over the size cap. Three of the eight are fixed in the worktree and verified (31 tests in those three files pass). Remaining: known-red path (shared file) and the online-quick.ts split.

Shipped 2026-11-28: on current main tests/repo is green (4665 passed); the 2026-11-27 failures were fixed by other merges. No change needed in tests/repo.
