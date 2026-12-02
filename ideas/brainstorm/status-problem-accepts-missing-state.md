---
status: idea
added: 2026-12-02
---

# statusProblem accepts a status without `state`

## Problem
`statusProblem` in tools/ci/pc-gate-notify.ts returns null for any JSON object, so `{}` or `{"sha":"x"}` (no `state`) counts as a healthy status and no `RED unreadable` line is written. `failingLocations` also throws a TypeError when `failure.detail` holds a non-string entry, which would crash a notifier tick.

## Proposed fix
Make `statusProblem` return `missing state` when `state` is not a string, and make `failingLocations` skip non-string detail lines.

## Test
The `it.fails` cases tagged KNOWN-BUG:status-problem-accepts-missing-state in tests/repo/pc-gate-notify-status-problem.test.ts; flip them to `it` with the fix.
