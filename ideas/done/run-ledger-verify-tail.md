---
status: done
added: 2026-12-01
---

# Run ledger parity check and tail CLI

## Problem

While the writers dual-write into runs.jsonl, nothing checks that the ledger agrees with the old tte-gate files, so cutover would be blind.

## Proposed fix

tools/ci/run-ledger-verify.ts: `runs:verify` (compares pc-runs.jsonl and nightly-history.jsonl against the ledger since the first ledger row; exit 0/1/2) and `runs:tail` (compact table of folded runs, filter by kind and machine). Read-only.

## Test

tests/repo/run-ledger-verify.test.ts: clean fixture, flipped verdict, empty ledger, tail filters.
