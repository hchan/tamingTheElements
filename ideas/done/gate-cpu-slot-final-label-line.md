---
status: done
added: 2026-11-30
sim: no
size: S
---

# gate-cpu-slot-final-label-line

## Problem
tools/ci/cpu-fallback.ts now ends with `notGateCommitLine(n)` ("NOT a full gate:commit: ..."), but in auto mode (TTE_CPU_FALLBACK_AUTO=1) tools/ci/cpu-slot.ts:180 prints FALLBACK_PASS_LINE after it, so the ambiguous line is last again.

## Fix
In cpu-slot.ts, print the same `notGateCommitLine` (import from cpu-fallback) after FALLBACK_PASS_LINE, or drop the duplicate line; assert the last non-empty stdout line in tests/repo/cpu-slot.test.ts (:139-142). Not done in WP gate-cpu-fallback-pass-label because cpu-slot.ts was held by another branch.
