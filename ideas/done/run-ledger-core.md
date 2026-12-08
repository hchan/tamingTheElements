---
status: done
added: 2026-12-01
---

# Single run ledger core: tools/ci/run-ledger.ts (append, fold, projections, rotation)

## Problem

Run results live in several files (pc-gate-history, nightly-history, pc-run-ledger, evidence) with different shapes, so one question ("what ran on this sha, and was it acked?") needs several readers.

## Proposed fix

Step 1 of the single-run-ledger plan: a new module only, nothing writes to it yet. `<git common dir>/tte-gate/runs.jsonl`, append-only, schema v:1, one row per start/end/note event keyed by runId. `appendRun` (one appendFileSync per line, under 4 KB, torn-line repair, Mac-only), `readRuns` (skips corrupt lines; `months:2` reads the newest archive too), `foldRuns` (later rows win field by field, notes merged), `gateHistory` / `nightlyHistory` projections, `rotate` (runs-YYYY-MM.jsonl). Later tasks dual-write, then switch readers.

## Test

tests/repo/run-ledger.test.ts: torn line skipped and repaired, 2 processes x 200 appends all parse, fold order, non-darwin refusal, rotation plus 2-month read, 4 KB cap.
