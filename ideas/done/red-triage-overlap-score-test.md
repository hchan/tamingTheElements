---
status: done
added: 2026-12-01
---

# red-triage overlapScore test

## Problem

`overlapScore` (tools/ci/red-triage.ts) counts how many files a suspect commit touched that match the failing locations, by path or by stem. It ranks suspects in every red-main brief, but no test names it, so a wrong count would silently mis-rank suspects.

## Proposed fix

Test-only. It is already exported; no behaviour change. Add tests/repo/red-triage-overlap-score.test.ts.

## Test

Exact path gives 1; a `file.ts:12:3` failing entry matches `file.ts`; a stem match (test vs source) gives 1; no overlap gives 0; two matching files give 2.
