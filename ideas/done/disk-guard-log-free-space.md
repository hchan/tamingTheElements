---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# disk-guard logs free space per run

The coordinator tick runs disk-guard.sh (disk hit 99% on 2026-11-28) but it only acts when space is low. Append one line per run (ISO time, free GB, percent used, number of worktrees removed) to a log outside any worktree (for example `~/Library/Logs/dev.tte.disk-guard.log`) so the free-space trend is visible and a slow leak shows up before 99%. If the script moves into `tools/ci/`, add a test of the line format.

Done 2026-11-29: script moved to tools/ci/disk-guard.sh (the ~/claudetmp wrapper should exec it); logs to ~/Library/Logs/dev.tte.disk-guard.log; test tests/repo/disk-guard-log.test.ts.
