---
status: done
priority: low
added: 2026-12-23
---

# pool:check stale-ideas skips ideas whose acceptance waits on nightly runs

## Problem

`pool:check --next` printed `stale-ideas 1: <slug> (merged, run idea:move <slug> done)` for an idea whose fix merged but whose acceptance needs 3 clean nightlies; moving it to done was wrong.

## Proposed fix

`isOpenParent` (tools/ci/pool-open-parent.ts) also treats an idea as open when an Acceptance / Done when section, or an `acceptance:` line, names a count of nightly or full runs (`watchesRuns`). Such ideas are not reported as stale, so no `idea:move` advice is printed.

## Test

tests/repo/pool-open-parent.test.ts (3 clean nightlies not stale; plain merged idea still stale).

## Outcome

Done: tests/repo/pool-open-parent.test.ts fails 2 cases on main without the change and passes with it.
