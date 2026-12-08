---
status: done
added: 2026-11-30
sim: no
size: S
---
# gate-locks: atomic stale-lock reclaim

`acquireLock` in tools/ci/gate-locks.ts reclaimed stale locks with a plain `rmSync` then re-create (also in browser-slot `tryAcquire`), so two claimers reclaiming the same stale lock could both win, or one could delete a fresh lock. Rename the stale dir to a unique name, re-check it is still stale, delete it, else put it back. Keep `ClaimLockBusyError` and `EXIT_CLAIM_LOCK_BUSY` unchanged. Test: a fresh lock appearing between the stale read and the reclaim survives.
