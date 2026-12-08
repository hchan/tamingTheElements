---
status: done
added: 2026-12-01
source: scout-c4-refill2
---

# run-ledger-verify-torn-lines

files: tools/ci/run-ledger-verify.ts, tools/ci/run-ledger-verify-files.ts, tests/repo/run-ledger-verify-files.test.ts
goal: runs:verify parity checks skip torn lines in the ledger and in pc-gate-history.jsonl (`historyRows`), so a corrupt source can verify clean. Add a skip or mismatch line `<file>: N torn line(s)` for each source that has them.
test: a pc-gate-history.jsonl with a torn line makes the FileCheck carry a "torn" entry. Fails today.
acceptance: torn lines are reported. Clean files give identical output.
sim: no
size: S
