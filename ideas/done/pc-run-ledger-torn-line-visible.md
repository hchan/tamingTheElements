---
status: done
added: 2026-12-02
---

# pc-run-ledger: torn lines vanish silently

## Problem

`readLedger` in tools/ci/pc-run-ledger.ts skipped any unparsable line (or a row without a string runId) with an empty catch. A torn red run then vanished from `== pc runs ==` and `pc:greens`, and the next `upsert` or `ack` rewrote the file without it. A silent check counts as red (owner 2026-12-01).

## Proposed fix

`readLedgerDetailed(file)` returns `{rows, torn}` (1-based line numbers). `readLedger` writes one stderr WARN naming the file and each line number. `unseen --ack` also prints a `WARN ledger: N unparsable ledger line(s)` row in the `== pc runs ==` text.

## Test

tests/repo/pc-run-ledger-torn-line.test.ts: a ledger with one good row, one torn line and one row lacking runId; asserts the line numbers and the stderr text. Fails without the change (missing exports).

Follow-up not done: upsert/ack still rewrite the file without the torn lines (they are warned about, not preserved).
