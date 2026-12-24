---
status: idea
added: 2026-12-24
priority: low
---

# cpu-slot load-wait timeout prints the slot timeout, not the time waited

## Problem
In tools/ci/cpu-slot.ts `decideWait` gives up after the load-wait cap (3 min, or 25 min for a builder-worktree gate:commit) while load1 is above the cap, but `withSlot` prints `timeoutMs` ("wait timed out after 1800 s"). Found by reading the code on 2026-12-24, not observed in a run. Also `skipLoadWait` is checked on every poll, although its comment says "on the first check", so a waiter on a held slot is dropped when load rises.

## Proposed fix
Print the measured wait in the timeout line (keep the `wait timed out after N s` form, resubmit-gate-decide.ts matches it), and either check `skipLoadWait` only on the first poll or correct the comment.

## Test
A unit test with a fake clock: a 3 min load wait prints 180 s.
