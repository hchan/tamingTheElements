---
status: done
added: 2026-12-02
---

# pool:check --release-abandoned: a failed git probe must not read as "worktree gone"

sim: no, size: S

## Problem

`worktreeActivity` (tools/ci/pool-release-abandoned.ts:38-46) returns `undefined` on any git error (line 45), not only for a missing worktree. `releaseVerdicts` (line 31) maps `undefined` to 0, and line 33 then reports "worktree gone" and releases. A claim older than an hour whose worktree still exists but whose `git rev-parse`/`git log` failed (lock, corrupt index, transient error) is released by `--yes`, dropping a live claim silently. Only caller: tools/ci/pool-check.ts:469.

## Proposed fix

Add an optional `worktreeExists` probe (default `existsSync`). When `lastActivity` is `undefined` but the path exists, the verdict is `kept: probe failed <path>`, printed loudly, and the claim is kept. A missing path stays "worktree gone". pool-check.ts needs no change.

## Test

tests/repo/pool-release-abandoned.test.ts: an existing path (a dir under `.scratch/`) whose probe returns undefined is kept and named; a missing path is released as "worktree gone".
