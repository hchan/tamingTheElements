---
status: done
added: 2026-11-30
sim: no
size: small
---

# pool-claim-lock: share one exclusive-lock helper with gate-locks

Left over from review-minors-pool-claim-lock. `tools/ci/pool-claim-lock.ts` (pid file, 30 s stale age) duplicates `tools/ci/gate-locks.ts` (owner.json, `tryAcquire`). Move the claim lock onto gate-locks (short max age, retry loop) and delete the duplicate stale logic; keep `ClaimLockBusyError` and exit 20. Needs a wait/retry wrapper since gate-locks `acquireLock` is non-blocking.
