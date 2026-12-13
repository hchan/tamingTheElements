---
status: done
added: 2026-12-02
---
# Restore the statusProblem empty-object case

## Problem
After a907f526 merged, tests/repo/pc-gate-notify-status-problem.test.ts lost its "accepts an empty object" case (`statusProblem('{}', null)` was null). The branch made a status without `state` a problem, so `{}` now yields 'missing state'; the case was dropped instead of updated.

## Proposed fix
Re-add the case asserting the current behaviour: `{}` is a problem ('missing state'), since a status without a state cannot be read as a gate result.

## Test
In tests/repo/pc-gate-notify-status-problem.test.ts: `expect(statusProblem('{}', null)).toBe('missing state')`.
