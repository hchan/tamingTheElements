---
status: done
added: 2026-11-30
sim: no
size: S
---

# mq-add-auto-rebase-ideas-conflicts

## Goal

mq-add and the merge queue auto-rebase when the only conflict is under ideas/, so rc=4 does not need a builder resume. Risk row (merge queue).

## Files

~/claudetmp/mq-add.sh and tools/ci/merge-queue.

## Acceptance

A test with an ideas-only conflict ends in a clean queued rebase instead of rc=4; a conflict outside ideas/ still gives rc=4.
