---
status: done
added: 2026-12-02
---

# pc-run-ledger: keep torn lines on rewrite

## Problem

`upsert` and `ack` in tools/ci/pc-run-ledger.ts rewrite the ledger from the parsed rows only, so any torn (unparsable) line is dropped on the first rewrite. The visibility fix only warns about the loss; the evidence of a red is destroyed.

## Proposed fix

`writeLedger` re-reads the file it replaces and appends every unparsable line verbatim after the parsed rows (appended, not in original position, documented in a comment). The next read still reports them.

## Test

tests/repo/pc-run-ledger-torn-line.test.ts: ledger with a torn middle line, run `upsert` and `ack`; the torn line is still in the file and `readLedgerDetailed` still reports it. Fails against the old code.
