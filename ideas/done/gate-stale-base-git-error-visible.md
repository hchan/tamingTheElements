---
status: done
added: 2026-12-02
---

# gate stale-base guard must surface git failures

## Problem

`checkStaleBase` in `tools/ci/gate-stale-base.ts` caught every git failure (no local `main` ref, not a repository) and treated it as 0 commits behind, so the guard passed silently exactly when it could not check.

## Proposed fix

A git failure becomes an explicit verdict: a stderr line with the git error, and refuse (or a WARNING under `TTE_GATE_ALLOW_STALE=1`). New pure `gitFailureVerdict`. Flip the two `it.fails` (KNOWN-BUG:gate-stale-base-test) in `tests/repo/gate-stale-base-check.test.ts` to `it`.

## Test

`tests/repo/gate-stale-base-check.test.ts`: missing main ref and non-repo directory (GIT_CEILING_DIRECTORIES keeps git from finding the worktree repo above `.scratch/`) both return a non-pass verdict.
