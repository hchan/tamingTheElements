---
status: done
added: 2026-12-02
sim: no
size: S
---

# nightly-fix-exit: a failed fallback status write is swallowed

## Problem

`ensureFixStatus` (tools/ci/nightly-fix-exit.ts:12-23) wraps everything, including `writeFixStatus` (line 19; mkdirSync and writeFileSync at tools/ci/nightly-fix-state.ts:73-74), in `try { ... } catch { return false; }`. A failed write (unwritable status dir, full disk) returns the same `false` as "a status already exists" (lines 15-17) and prints nothing. Callers ignore the value: tools/ci/nightly-fix.ts:43 (returns 2 anyway), tools/ci/nightly-fix.ts:58 (returns `rc`, so rc 0 with a failed write reports success), and the exit/signal handlers (nightly-fix-exit.ts:42, 47). The needs-human status the exit guard exists to guarantee is silently missing (owner 2026-12-01: a silent check counts as a red).

## Proposed fix

Return `'written' | 'present' | 'failed'` instead of a boolean. In the catch, print `nightly:fix: could not write fallback status in <dir>: <error>` to stderr and return `'failed'`. In tools/ci/nightly-fix.ts:58, a `'failed'` result turns rc 0 into 1.

## Test

tests/repo/nightly-fix-exit.test.ts: a regular file where the status dir should be gives a stderr line naming the path and the error and result `'failed'`; the normal path still returns `'written'` then `'present'`.
