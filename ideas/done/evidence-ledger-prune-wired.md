---
status: done
priority: low
added: 2026-12-08
---

# Evidence ledger pruning wired

Slice of [rearch-evidence-and-single-pusher](../in-progress/rearch-evidence-and-single-pusher.md).
Done: `pruneEvidenceFile(path, nowIso, keepDays = 30)` in tools/ci/evidence.ts (torn lines kept, temp file then rename, no-op when nothing dropped), called once from `recordGateEvidence` after `appendEvidence`, shadow only. Test: tests/repo/evidence-prune.test.ts.
