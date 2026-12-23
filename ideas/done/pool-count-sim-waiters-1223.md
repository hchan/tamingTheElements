---
status: done
priority: low
added: 2026-12-23
---

# The Stop hook counts a builder as finished while its own background balance sim still runs, so it orders extra launches

## Problem

The Stop hook counts a builder as finished while its own background balance sim still runs, so it orders extra launches

## Proposed fix

New pure helper `liveWorktrees` in tools/ci/pool-live.ts (owner.json of `cpu-slot-N` and `cpu-wait-<pid>` locks: pid alive and cwd under `.claude/worktrees/<slug>`). The Stop hook calls it (fail-open, tl-bound) and counts each such worktree not already counted or named by a running output.

## Test

tests/repo/pool-live.test.ts (live pid counts, dead pid and non-worktree cwd do not; fails on old main since the helper is absent).

## Outcome

Done. Hand run of the hook with an empty session and the real slot dir printed "~3 of 7 ... still writing" (three sim worktrees counted). Test: tests/repo/pool-live.test.ts.
