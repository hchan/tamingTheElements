---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# mq-add prints diff stat and queue length, refuses identical-on-main branches

Problem: queueing gives no scope view, and a branch whose files already exist identically on main still gets queued (complements mq-add-refuse-merged-slug).
Change: print the diff stat and current queue length when queueing; refuse when every changed file is byte-identical on main.
Files: tools/ci/mq-add.sh (or the ~/claudetmp/mq-add.sh equivalent), its test.

Done: mq-add.ts prints diff stat and queue length and refuses byte-identical branches (rc 66).
