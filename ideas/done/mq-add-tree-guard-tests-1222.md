---
status: done
added: 2026-12-22
priority: medium
size: S
sim: no
class: process
---
# mq-add: run the fast whole-tree guard tests before queueing

On 2026-12-22 two rows reached the front of a 27-row queue and were reverted by the post-merge cross-test on guards that take under a second: worktree-agent-ae5b72a (tests/repo/no-tmpdir-in-tests.test.ts: a new test called tmpdir()) and worktree-agent-aa9f587 (tests/repo/no-low-test-timeouts.test.ts and test-timeout-floor.test.ts). mq-add's add-time checks (`checks` in tools/ci/mq-add-guard.ts) run only the branch's touched tests, so tree-wide guards never run before the queue. Fix: when the branch changes any `*.test.ts` or tests/ file, the checks also run a short fixed list of whole-tree guard tests (those three) on the branch tip and refuse (78) with the failing test name. Test: a pure helper picks the guard list from a changed-file list (test files changed: list; docs only: empty), and fails on old main because the helper does not exist.

## Files
- tools/ci/mq-add-guard.ts
- tests/repo/mq-add-guard.test.ts

## Outcome
Added `treeGuardTests` and `TREE_GUARD_TESTS` in tools/ci/mq-add-guard.ts; `checks` runs the three guards when a test file changed and refuses (78) naming the failing guard. Test: tests/repo/mq-add-guard.test.ts (describe `treeGuardTests`).
