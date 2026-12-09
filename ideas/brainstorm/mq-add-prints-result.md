---
status: idea
priority: low
added: 2026-12-09
---

# mq-add.sh reports the merge result itself

`~/claudetmp/mq-add.sh` appends to `mq.queue` and prints nothing, so a dropped or refused add (rc=18 done twin on 2026-12-09, a launchd branch that did not show in the log for a tick) is only found by the next tick's log read. Change: the helper (or a small `mq-wait` companion) waits with `sh tools/ci/wait-until.sh` for the branch's `mq:` line and prints `rc=N` plus the refusal text. The helper lives in `~/claudetmp`, so the fix is coordinator-owned; the idea records it so it is not forgotten.
