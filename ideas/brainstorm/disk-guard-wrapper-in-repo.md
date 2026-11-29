---
status: idea
added: 2026-11-29
sim: no
size: S
---

# Disk-guard wrapper in repo

`~/claudetmp/disk-guard.sh` still execs `disk-guard-v2.sh`. Make the coordinator tick call `tools/ci/disk-guard.sh` from the repo so the guard is versioned and tested.
