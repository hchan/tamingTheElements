---
status: done
added: 2026-12-18
sim: no
size: S
priority: medium
---

# Tests for tools/ci/merge-queue-fork.ts

`tests/repo/merge-queue-fork.test.ts` covers forkBehind and alreadyMerged (temporary git repo), staleForkMessage, parseMergeTreeConflicts and ensureForkFresh (fakes), including fork point equal to main, too far behind and the refresh decision.
