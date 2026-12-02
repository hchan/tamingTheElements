---
status: idea
added: 2026-12-02
---

# PC gate: cancelled or superseded job writes no evidence row

## Problem

`collect()` in tools/ci/pc-gate.ts calls `recordEvidence` only when `rc !== undefined && s.sha`. The cancel-stale branch of `tick` (cancelled job, and "server no longer lists the job") records a PcRun via `recordRun` but never an evidence row, so the evidence ledger silently lacks that run. The no-throw test in tests/repo/evidence-writers.test.ts only covers a missing tree, not an unwritable ledger path.

## Proposed fix

Write one `gate-commit` row with verdict `not-run` (existing value, no union widening) for a cancelled or superseded job that has a sha, in both cancel-stale record paths. Keep it best effort via `recordEvidence`.

## Test

A tick that cancels a stale pending job leaves one `not-run` row for its sha (fails without the fix). `recordEvidence` with a ledger path that is a directory does not throw.
