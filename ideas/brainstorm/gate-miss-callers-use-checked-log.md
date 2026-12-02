---
status: idea
added: 2026-12-01
sim: no
size: S
blocked-by: gate-miss-main-log-git-failure merged
---

# Gate-miss callers must use readMainLogChecked

## Problem

Branch `gate-miss-main-log-git-failure` added `readMainLogChecked`, but `tools/ci/pc-gate.ts`, `pc-greens.ts` and `slo-check.ts`
still call `readMainLog`, which returns `[]` on a git failure, so a missed slot still counts as zero misses.

## Proposed fix

Switch the three callers to `readMainLogChecked` and map an unknown result to "unknown" (or red) in their output instead of zero.

## Test

For each caller, a test with a stubbed failing git log expects an unknown/red verdict; it fails today because the result is `[]` and the count is zero.
