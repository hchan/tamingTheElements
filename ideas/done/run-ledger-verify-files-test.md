---
status: done
added: 2026-12-01
---

# run-ledger-verify-files-test

## Problem

tools/ci/run-ledger-verify-files.ts (the runs:verify parity checks against the old status and history files) had no test.

## Proposed fix

Add tests/repo/run-ledger-verify-files.test.ts with temp dirs under `.scratch/`. No source change.

## Test

Six cases: absent files skipped, agreement, state mismatch, sha mismatch, pushed mismatch, predates-ledger skip. Dropping the sha check turns "reports a sha mismatch" red.
