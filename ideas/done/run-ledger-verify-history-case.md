---
status: done
added: 2026-12-01
---

# run-ledger-verify-history-case

## Problem

The pc-gate-history.jsonl branch of tools/ci/run-ledger-verify-files.ts had no test.

## Proposed fix

Append cases to tests/repo/run-ledger-verify-files.test.ts: row agrees with ledger, state mismatch, sha mismatch (only checked when states agree), job id absent from the ledger, malformed/blank/old lines skipped.

## Test

tests/repo/run-ledger-verify-files.test.ts (11 tests). Breaking the state comparison makes "reports a state mismatch" fail.
