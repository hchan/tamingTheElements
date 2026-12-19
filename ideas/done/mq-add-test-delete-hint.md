---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# mq-add: hint before queueing a test deletion

A branch that deletes `*.test.ts` files with a tip subject lacking split/delete/remove/drop/move gets rc=9 from the runner
only after waiting in the queue. `tools/ci/mq-add.sh` now detects it (`git diff --diff-filter=D --name-only main...<branch>`)
and prints a one-line hint with the `git -C <worktree> commit --amend -m "Split ..."` fix before queueing (it still queues).
Decision logic: `tools/ci/mq-add-test-delete-pure.ts`, pinned by `tests/repo/mq-add-test-delete-hint.test.ts`.

Closed 2026-12-19: shipped in 84295596c
