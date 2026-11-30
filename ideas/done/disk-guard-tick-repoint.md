---
status: done
added: 2026-11-29
sim: no
size: S
---

# Repoint the disk-guard tick to tools/ci/disk-guard-tick.sh

The cron tick still calls `~/claudetmp/disk-guard.sh`, which execs `disk-guard-v2.sh`. The repo now has `tools/ci/disk-guard-tick.sh`. Change the tick (cron prompt and coordinator-loop docs) to call the in-repo script, confirm it does the same cleanup of merged worktrees, then delete the claudetmp copies. Supersedes the wrapper step in `disk-guard-wrapper-in-repo`; close that one when this lands.

Done: 253d1070c
