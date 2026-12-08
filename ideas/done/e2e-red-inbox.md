---
status: done
added: 2026-12-01
---

# Short e2e reds are invisible outside the builder's worktree

## Problem

A short e2e run that exits non-zero leaves its result only in the builder's own worktree (`.scratch/e2e-result.json`), so the coordinator never sees it.

## Proposed fix

`writeE2eResult` calls `appendE2eRed` (tools/ci/e2e-red-inbox.ts): one JSON line per non-zero exit in `<git common dir>/tte-gate/e2e-red-inbox.jsonl` (at, sha, branch, lane, machine, code, up to 10 failing file:line, worktree). Never throws, never changes the exit code. `readE2eRedInbox` reads it. Detection only; a coordinator tick reader is a follow-up.

## Test

tests/repo/e2e-red-inbox.test.ts: exit 1 gives one row, exit 0 none, unwritable path does not throw.
