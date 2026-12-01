---
status: done
added: 2026-11-30
---
# Unit tests for tools/ci/nightly-lock.ts

tools/ci/nightly-lock.ts (lockBody, parseLockPid, lockDead) had no direct test; acquireLock lives in nightly-fix-state.ts and uses it. Add tests/repo/nightly-lock.test.ts covering acquire, dead-holder via lockDead, live-holder refusal and stale takeover. The file has no release function: a release is a plain removal of the lock file by the caller.
