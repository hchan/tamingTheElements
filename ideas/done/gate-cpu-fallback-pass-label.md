---
status: done
added: 2026-11-30
sim: no
size: S
---

# gate-cpu-fallback-pass-label

## Problem
After a cpu-slot timeout the gate runs tools/ci/cpu-fallback.ts instead of gate:commit. Its success line, "cpu-fallback pass (manual fallback, not gate:commit)", is easy to misquote in a builder report as a gate pass.

## Evidence
- tools/ci/cpu-fallback.ts:36 prints the line only when TTE_CPU_FALLBACK_AUTO is not `1`.
- tools/ci/cpu-slot.ts:46 `FALLBACK_PASS_LINE` and :180 prints it again after the auto fallback (code 0), so the same wording appears from two places.
- It is tested only as a substring (tests/repo/cpu-slot.test.ts:139-142).

## Proposed fix
Print one final line, last in the output, from a single place: `GATE RESULT: fallback checks passed; gate:commit did NOT run` for the fallback and `GATE RESULT: gate:commit ran and passed` for a real run (and a FAIL form). Reuse the constant in both files.

## Test that fails without it
In tests/repo/cpu-slot.test.ts assert the last non-empty stdout line of the fallback path equals the new "gate:commit did NOT run" line, and that a real gate run ends with "gate:commit ran" (neither exists today).
