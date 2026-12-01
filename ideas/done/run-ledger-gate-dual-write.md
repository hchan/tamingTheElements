---
status: done
added: 2026-12-01
---

# Gate runs dual-write to the single run ledger

## Problem

PC-gate results live only in pc-runs.jsonl and pc-gate-status.json; the single run ledger (tools/ci/run-ledger.ts, runs.jsonl) has no gate rows. Also `resolveReds` in pc-gate.ts did its read-modify-write of pc-runs.jsonl without the ledger lease, so a concurrent `upsert` could be overwritten.

## Proposed fix

Dual-write only (old files stay the source of truth, no reader changes). `upsert` appends an `end` row (kind gate, lane commit or fast, machine, sha, verdict, code, failing, reason from stage, logRef, rawId/redClass when known); `ack` appends a `note` row (`note.ack`); `submitJob` appends a `start` row; `resolveReds` now runs under `withLedgerLease` and appends a `note` row (`note.resolvedBy`) per resolved red. Appends go through `mirrorRow`, which swallows every error (appendRun throws off darwin), so exit codes and the old files never change.

## Test

tests/repo/pc-run-ledger-dual-write.test.ts: end row fields, ack note, a throwing appendRun leaves pc-runs.jsonl byte-identical, resolveReds blocks a concurrent upsert (lease) and appends a resolvedBy note. Fails with the source change reverted (3 of 4 fail).
