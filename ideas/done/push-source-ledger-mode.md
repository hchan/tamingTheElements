---
status: done
added: 2026-12-01
---

# nightly-push-source: add a ledger-only mode

## Problem

`tools/ci/nightly-push-source.ts` has only `legacy` and `compare` modes; `nightly-push-dry --source ledger` just aliases `compare`, so the ledger alone is never the decision source.

## Proposed fix

Add a real `ledger` mode that decides from the ledger only, once the ledger is trusted (compare runs agree for a stretch of nights). Keep `compare` for diagnosis.

## Test

Unit test in the nightly-push-source tests: `ledger` mode ignores legacy input and differs from `compare` when the two disagree.
