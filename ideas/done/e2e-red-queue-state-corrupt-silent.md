---
status: done
added: 2026-12-02
sim: no
size: S
---

# e2e red queue: corrupt state file is silently replaced

## Problem

`loadState` in `tools/ci/e2e-red-queue.ts:144-150` wraps read and parse in one `try`/`catch` that returns `EMPTY` for every error, including a file that exists but does not parse (partial write, manual edit). `main` then calls `saveState` (`:171-174` for `add`, `:178` for `run`), which overwrites the file with the empty-plus-new state. The whole queue (reds, rounds, `lastSubmitAt`, `lastHold`) is lost with no message.

## Proposed fix

In `loadState`, return quiet `EMPTY` only for ENOENT. For a file that exists but does not parse: write a stderr warning naming the path and the error, copy the file to `<path>.corrupt-<n>` (first unused n) before any save, then return `EMPTY` so callers continue.

## Test

`tests/repo/e2e-red-queue.test.ts`, fixtures under the worktree `.scratch/`: (1) a corrupt file gives a stderr warning plus a `.corrupt-1` backup with the original bytes; (2) a missing file returns `EMPTY` with no warning and no backup.
