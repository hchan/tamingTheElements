---
status: done
added: 2026-12-01
sim: no
size: S
---

# queueDepth: an unreadable cpu-slot dir is unknown, not an empty queue

`tools/ci/pool-queue-depth.ts` `queueDepth` returned 0 on any error, so an unreadable `tte-cpu-slots` dir (EACCES, ENOTDIR) looked like an empty queue to `coord:show` and the Stop hook's `--at-cap`. Return 0 only for ENOENT; otherwise warn on stderr and return -1 (unknown), which `depthLine` prints as UNKNOWN, `atCap` treats as not at cap (the hook keeps ordering launches) and `launchCap` limits to one launch.
