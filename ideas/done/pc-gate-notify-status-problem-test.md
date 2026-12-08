---
status: done
added: 2026-12-02
---

# Test pc-gate-notify statusProblem and failingLocations

## Problem
`statusProblem` (decides whether the notifier reports a broken gate status file) and `failingLocations` (the file:line on a RED line) in tools/ci/pc-gate-notify.ts had no direct tests; a silent regression would hide a corrupt status or a bare "red".

## Proposed fix
Add tests/repo/pc-gate-notify-status-problem.test.ts covering both pure functions, with mutation proof.

## Test
Valid, read error, empty, torn JSON, non-object and missing-state statuses; red with and without locations, green, and malformed lists for failingLocations.
