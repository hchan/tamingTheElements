---
status: done
added: 2026-11-30
sim: no
size: S
---

# merge-queue-rebase-one-sided-ideas-delete-conflict

## Goal

When one side deleted or moved an idea file (brainstorm to done) while the other side edited it, the merge queue rebase and merge fall through to rc 4. Resolve by following the move and applying the edit at the new path. Related, narrower: [mq-add-auto-rebase-ideas-conflicts](../done/mq-add-auto-rebase-ideas-conflicts.md) handles only content conflicts under ideas/.

## Files

tools/ci/merge-queue*.ts and their tests. Risk row (merge queue).

## Acceptance

A test with a one-sided delete or rename of an idea file against an edit of the same file ends in a clean rebase with the edit at the new path; the test fails without the change. A conflict outside ideas/ still gives rc 4. `gate:commit` green.
