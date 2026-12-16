---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# merge-queue-tests-off-tmpdir

Three merge-queue tests now use scratchDir() with cleanup; LEGACY_TMPDIR_USERS is empty. no-tmpdir-in-tests went red listing exactly the 3 files before the migration; the guard test now removes its planted dir.
