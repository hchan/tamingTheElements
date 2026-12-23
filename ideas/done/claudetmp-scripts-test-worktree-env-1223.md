---
status: done
priority: low
added: 2026-12-23
---

# claudetmp-scripts '--wait returns the result exit' test fails in agent- worktrees

## Problem

mq-add.sh --wait runs tools/ci/wait-until.sh, which exits 3 inside agent- worktrees, so the test was red for builders.

## Proposed fix

Pass TTE_WAIT_UNTIL_OK=1 in the child env of the --wait calls only (not globally, not in wait-until.sh).

## Test

tests/repo/claudetmp-scripts.test.ts

## Outcome

Fixed in tests/repo/claudetmp-scripts.test.ts: red (exit 3) from an agent- worktree before, green after; tests/repo/wait-until.test.ts refusal test unchanged.
