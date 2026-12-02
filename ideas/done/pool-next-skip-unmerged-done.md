---
status: done
added: 2026-12-02
---

# pool:check --next must not list ideas that the claim would reject as done

## Problem

`pool:check --next` could list ideas that `--claim` would reject as already done.

## Proposed fix

--next now uses the same claimDoneReason helper as --claim and labels blocked lines 'done on unmerged branch' (tools/ci/pool-check.ts, pool-check-next.ts).

## Test

tests/repo/pool-check-next-done-parity.test.ts (new).
