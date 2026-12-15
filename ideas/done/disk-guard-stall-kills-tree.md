---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Disk guard: stall kill takes the whole process tree

`tools/ci/disk-guard.sh` stall watchdog used `pkill -P`, killing only direct children, so grandchildren survived. Fix: recursive `kill_tree` via `pgrep -P` (no setsid on macOS). Test in tests/repo/disk-guard-exit-status.test.ts.
