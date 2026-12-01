---
status: done
added: 2026-11-30
size: M
sim: no
---
# pool:check --claim exclusive lock

Two `pool:check --claim` runs can race between `readClaims` and `writeClaims`, so both win the single sim slot or the same shared file.

Fix: wrap the read-modify-write in an exclusive mkdir lock that records the holder pid, recovers a stale lock (dead pid or older than a short bound), and add jitter to the `--wait` retry delay so two waiters do not retry in lockstep.

Files: tools/ci/pool-check.ts, tools/ci/pool-claim-wait.ts, tools/ci/pool-claim-lock.ts, tests/repo/pool-claim-lock.test.ts.
Test: two concurrent `--claim --sim yes` runs give exactly one exit 0 and one exit 12.
