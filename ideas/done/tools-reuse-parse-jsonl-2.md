---
status: done
sim: no
size: S
added: 2026-12-08
---

# Reuse parseJsonl in red-inbox and run-ledger-verify-files

Both hand-roll a JSONL split loop; swap for `parseJsonl` (tools/ci/jsonl-read.ts) with identical blank/torn handling. pc-run-ledger.ts stays (needs line index).
