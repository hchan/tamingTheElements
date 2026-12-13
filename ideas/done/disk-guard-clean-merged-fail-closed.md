---
status: done
added: 2026-12-13
sim: no
size: S
priority: medium
---

# Disk-guard clean()/merged() fail closed

`tools/ci/disk-guard.sh` treated a failing `git status` (broken gitdir) as clean and a failing `git rev-list`/`git cherry` as merged, so tier 1 could force-remove a worktree it never checked.

Fixed: `clean()` and `merged()` return false on any git error; a non-integer `IDLE_MIN` falls back to 60 with a stderr note; a failed `mkdir "$LOCKD"` (other than already held) exits 2. Test: `tests/repo/disk-guard-fail-closed.test.ts`.
