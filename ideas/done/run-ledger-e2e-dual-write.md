---
status: done
added: 2026-12-01
---

# E2E and precheck runs dual-write to the run ledger

## Problem

The nightly e2e flow wrote only nightly-status.json, nightly-history.jsonl and nightly-precheck.json; the single run ledger (tools/ci/run-ledger.ts, runs.jsonl) saw none of it.

## Proposed fix

tools/ci/nightly-e2e-ledger.ts (new) holds a never-throwing `appendRunSafe` plus row builders; tools/ci/nightly-e2e.ts calls them. Kinds: `e2e` (lane full, machine pc): start row on submit (runId = PC job id), end row on collect (verdict ok/red/not-run, counts, failing <= 10, redClass unrecorded|known-red, rawId, ranOn, logRef), and an end-only `not-run` row with reason when submit fails or the precheck blocks it. Kind `precheck` (machine mac): start and end row around gate:commit. Dual-write only: the old files stay the source of truth, no reader changes. The local `appendRunSafe` can be swapped for the one in nightly-case-a.ts once that lands.

## Test

tests/repo/nightly-e2e-run-ledger.test.ts (4 of 5 fail without the change; the fifth asserts an unwritable ledger never changes exit codes).
