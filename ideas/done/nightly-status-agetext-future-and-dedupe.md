---
status: done
added: 2026-12-02
sim: no
size: S
---

# nightly-status: ageText hides a future timestamp as 0 h; dedupe drops later errors

## Problem

ageText in tools/ci/nightly-status.ts (line 296) uses Math.max(0, ...), so a finishedAt in the future (clock skew or a bad write) prints `0 h old`, which looks fresh and can hide a stale red. Separately dedupeByTitle (line 146) collapses entries with identical file+title and keeps the first, so a later entry with a different error message is dropped.

## Proposed fix

Return `age unknown (future timestamp)` when the time is more than a few minutes ahead of nowMs. In dedupeByTitle keep the first error and the distinct later error messages (count in `times`, list the variants).

## Test

Tests: ageText with finishedAt 3 h ahead is not `0 h old`; dedupeByTitle over two same-title entries with different errors retains both error texts.

Closed 2026-12-09 (ideas-closeout-2026-12-09): done on main, evidence: ideas/done/nightly-status-future-age-visible.md and nightly-status-dedupe-keeps-errors.md: ageOf reports a future timestamp, dedupeByTitle keeps otherErrors (tests/repo/nightly-status-dedupe-errors.test.ts).
