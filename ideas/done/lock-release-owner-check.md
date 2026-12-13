---
status: done
added: 2026-12-13
priority: medium
---
# Lock release checks the owner

`nightly-watch.ts` removed the watch lock without checking the pid, so a watcher whose lock was judged dead could delete the live lock of the watcher that took over. `releaseWatchLock` now removes the lock only when it names this pid (or is unreadable/absent), and the stale branch of `acquireWatchLock` removes only the dead pid it read. `nightly-fix-state.ts` `releaseLock` removes the `nightly-fix.lock` mirror only when it still names this process. Tests in `tests/repo/nightly-watch.test.ts` and `tests/repo/nightly-fix-state-pure.test.ts`.
