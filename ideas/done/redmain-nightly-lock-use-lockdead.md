---
status: done
added: 2026-11-30
---
# redmain-fix: judge nightly-fix.lock with lockDead

`tools/ci/redmain-fix.ts` `nightlyLockHeld` still treats the lock as held when its mtime is under 12 h. Now that the lock carries a pid (`tools/ci/nightly-lock.ts`), use `lockDead` (read the lock text for the pid) so a hard-dead nightly job does not block redmain:fix. Also name the `(rc ?? 1) || 1` expression in `nightly-diagnose-slot.ts`.
