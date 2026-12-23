---
status: done
priority: low
added: 2026-12-23
---

# mq-add rc 79 (stray commits) cost three builders a retry today after they merged another builder's queued branch; the refusal should print the exact recovery

## Problem

mq-add rc 79 (stray commits) cost three builders a retry today after they merged another builder's queued branch; the refusal only said "rebase onto main".

## Proposed fix

Pure `recoveryHint` in tools/ci/mq-add-guard-hint.ts: lists the stray commits (with other branches containing them), the branch's own commits oldest first, and `git reset --hard refs/heads/main && git cherry-pick <own shas>`. `strayMessage` and `staleMessage` use it. When 79 fires is unchanged.

## Test

tests/repo/mq-add-stray-recovery-hint.test.ts.

## Outcome

Done: refusals print the ready-to-run recovery; covered by tests/repo/mq-add-stray-recovery-hint.test.ts.
