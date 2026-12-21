---
status: idea
added: 2026-12-20
size: S
priority: medium
sim: no
class: process
---

# Merge-time check for reverted shas

Follow-up from mq-reverted-merge-reenters-1220: the reverted-sha refusal runs only at mq-add time, so a branch queued before a revert still merges. Add the same check in tools/ci/merge-queue.ts before merging, with its own rc. Also add a docs/REPO-MAP.md row for tools/ci/mq-reverted-shas.ts. Test: queue B, then revert A, then run the queue; B is refused.
