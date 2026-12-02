---
status: done
added: 2026-12-02
---

# checkStaleBase has no unit test and passes on git errors

## Problem

`checkStaleBase` in `tools/ci/gate-stale-base.ts` (the git wrapper of the gate stale-base guard) had no direct test; only the pure `staleBaseVerdict` and the gate:commit call site were covered. Its `catch` treats every git failure (no `main` ref, not a repository, git missing) as "0 commits behind", so the guard silently passes exactly when it cannot check. A worktree on a repo without a local `main` is never refused.

## Proposed fix

In `checkStaleBase`, distinguish "main ref absent" from other errors; on any failure return a verdict that surfaces (refuse, or a warning message naming the git error, honouring `TTE_GATE_ALLOW_STALE=1`). Then drop the two `it.fails` in `tests/repo/gate-stale-base-check.test.ts`.

## Test

`tests/repo/gate-stale-base-check.test.ts` uses temp git repos under `.scratch/`: fresh base, exactly at limit, past limit (refuse), env opt-out (warning), plus two `it.fails` tagged `// KNOWN-BUG:gate-stale-base-test` for a missing main ref and a non-repo directory, which pin the silent pass.
