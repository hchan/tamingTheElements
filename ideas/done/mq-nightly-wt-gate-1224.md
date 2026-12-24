---
status: done
priority: medium
class: bug
added: 2026-12-24
sim: no
size: S
---

# The merge queue does not wait for the nightly job's gate

## Problem

`gateOnMain` in `tools/ci/merge-queue.ts` skipped gate runs only when their command line contained `worktrees`. The nightly job runs its full gate in its own checkout, `.scratch/nightly-wt`, so every merge waited for it, up to the 30 minute timeout. On 2026-12-24 a merge that started at 02:04 stood still for over 15 minutes.

## Proposed fix

Skip runs from `.scratch/nightly-wt` too. A gate on main itself still holds the queue.

## Outcome

Done as proposed. Test: `tests/repo/merge-queue.test.ts`.
