---
status: idea
added: 2026-12-02
---
# gate-result.json carries no failing file:line or detail on red

## Problem
GateResult has only gate, sha, exit, startedAt, finishedAt, dirty. A red result says exit 1 but not which step or file:line failed, so the coordinator must re-read the gate log.

## Proposed fix
Add an optional `detail?: string` (first failing step and file:line) to GateResult and an optional argument to `writeGateResult`, filled by gate-fast from its failure summary. Flip the `it.fails` tagged KNOWN-BUG:gate-result-no-red-detail.

## Test
The pinned `it.fails` case in tests/repo/gate-result-write.test.ts becomes a normal `it`.
