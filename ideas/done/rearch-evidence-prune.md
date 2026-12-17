---
status: done
priority: medium
added: 2026-12-08
---

# Evidence ledger pruning (pure function)

Slice 5h of [rearch-evidence-and-single-pusher](../in-progress/rearch-evidence-and-single-pusher.md).
Goal: pure `pruneEvidence(rows, nowIso, keepDays = 30)` in tools/ci/evidence.ts; drops rows older than keepDays but always keeps the newest row per check; no I/O, no caller (shadow mode unchanged).
