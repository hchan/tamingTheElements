---
status: done
added: 2026-11-29
---

sim: no | size: S

# merge-queue-skip-already-merged-branch

`merge:queue` (mq) should skip a branch that is already merged into main and report rc=0, not re-queue it. A no-op branch whose content is already on main must not yield rc=4. Test: queue a merged branch and a no-op branch; both exit 0 and leave the queue entry cleared.
