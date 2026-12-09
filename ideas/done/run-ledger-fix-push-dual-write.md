---
status: done
added: 2026-12-01
---

# Fix and push status dual-write to the run ledger

## Problem

The single run ledger (`tools/ci/run-ledger.ts`) only had gate/e2e writers planned; the nightly push, fix and precheck status writes were not in it.

## Proposed fix (done, T5)

`appendRunSafe` (nightly-case-a.ts) appends one `end` row after each status write: `push` rows from every `nightly-push.ts` status write (`appendPushRun`), `fix` rows from `writeFixStatus`, `precheck` rows from `recordPrecheckBlockers`. try/catch around `appendRun` (it throws off darwin), one stderr line on failure; status files unchanged and still the source of truth; no readers changed.

## Test

tests/repo/nightly-run-ledger-dual-write.test.ts: a push appends one row with pushed/blockers; a throwing appendRun leaves the status file identical.
