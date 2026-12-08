---
status: done
added: 2026-12-01
---

# runs:verify also checks the status files

## Problem

`runs:verify` compares the ledger only with pc-runs.jsonl and nightly-history.jsonl. The other source-of-truth files (pc-gate-history.jsonl, nightly-push-status.json, nightly-fix-status.json) are dual-written too but never checked, so a cutover could silently lose them.

## Proposed fix

tools/ci/run-ledger-verify-files.ts: compare `gateHistory` rows by jobId (state, sha) and the newest push and fix ledger rows against the two status files (state, sha, pushed). One line per mismatch `<file>: <field> ledger=<x> file=<y>`; a missing old file is a `SKIP` line. Exit codes unchanged; `--dir` covers all files.

## Test

tests/repo/run-ledger-verify.test.ts: matching files exit 0, a push status with another sha exits 1 with the line, a missing fix status skips and exits 0.
