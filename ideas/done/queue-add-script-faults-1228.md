---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Three faults in the merge-queue add script

## Goal

The reverted-commit check starts git a constant number of times, tests the queue tools start inherit no `MQ_ADD_*` override, and a
branch that joins several ideas is compared with the brief of the idea its row subject names.

## Files

- `tools/ci/mq-reverted-shas.ts`
- `tools/ci/mq-test-env.ts`
- `tools/ci/mq-add.ts`
- `tools/ci/mq-add-guard.ts`
- `tools/ci/mq-add-guards-precheck.ts`
- `tools/ci/mq-add-idea-checks.ts`
- `tools/ci/merge-queue.ts`
- `tools/ci/merge-queue-recent.ts`
- `tools/ci/merge-queue-repo-guard.ts`
- `tools/ci/merge-queue-sheets-conflict.ts`

## Acceptance

Each fault fixed has a test that fails before its fix.

## Outcome

- The reverted-commit check lists `main..<branch>` once and looks each recorded sha up in it, instead of up to two `git merge-base`
  calls per entry (120 git processes for 60 entries before, 2 now). `tests/repo/mq-reverted-merge-reenters.test.ts`.
- Every test run the queue tools start gets `queueTestEnv()` (`tools/ci/mq-test-env.ts`), which drops `MQ_ADD_*`.
  `tests/repo/mq-test-env.test.ts`.
- The "files outside the brief" check takes the idea from the `(slug)` of the given row subject; a slug with no idea file on the
  branch means no brief. A subject with no `(slug)`, or no subject, uses the newest commit's as before. No reason for the newest
  commit was found in the history. `tests/repo/mq-add-guard.test.ts`.

Unproven: the real queue was not run. The launches in `mq-add.ts`, `merge-queue.ts` and the sheet-index resolution are checked
by reading their source, not by running them.
