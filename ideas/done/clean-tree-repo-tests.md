---
status: done
added: 2026-12-01
---

# Linux-only repo test reds reach main because builders test in a dirty Mac tree

## Problem

On 2026-12-01 the hourly PC gate (Linux) went red on tests/repo tests that passed on the Mac: `tools/ci/run-ledger.ts` throws unless the platform is darwin, and tests leaned on Mac state (untracked files, TZ, HOME).

## Proposed fix

`tools/ci/clean-tree-test.ts` (`pnpm test:clean-tree`): for a diff touching tools/ci or tests/repo, run the related repo tests in a temp `git worktree` of HEAD under `.scratch/` with TZ=UTC, a temp HOME and TTE_PLATFORM=linux; `run-ledger.ts` reads `process.env.TTE_PLATFORM ?? process.platform`. `check:builder` runs it for risk rows.

## Test

`tests/repo/clean-tree-test.test.ts`: an untracked file is visible in place but not in the clean tree; run-ledger under TTE_PLATFORM=linux throws as on Linux.
