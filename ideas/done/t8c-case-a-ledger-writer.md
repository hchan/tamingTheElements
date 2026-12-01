---
status: done
added: 2026-12-01
---

# T8 C case-A ledger writer

## Problem

The guarded Case A re-run marker (`nightly-case-a-rerun.json`) was the only record of a re-run and lived outside the single run ledger.

## Proposed fix

`writeCaseAMarker` in tools/ci/nightly-case-a.ts also calls `appendRunSafe` with a `precheck` / `note` row (`runId case-a-<iso>`, `note.taken 'case-a'`). Kind is `precheck`, not `push`, so runs:verify's latest-push check is unaffected. The marker file and the reader are unchanged (the reader switch is task E).

## Test

tests/repo/nightly-case-a-ledger.test.ts mocks `appendRun` (OS independent), asserts the row and the unchanged marker file.
