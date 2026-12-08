---
status: done
added: 2026-12-01
sim: no
size: S
blocked-by: the 02:00 push (merge-queue files are frozen until then)
---

# Merge queue holds non-fix branches under a PC gate freeze

Problem: mq-add / merge:queue rejects non-fix branches with rc 13 under a PC gate freeze, so the coordinator re-queues them by hand.

Evidence: seen repeatedly on 2026-12-01 evening during the freeze.

Fix: keep such branches queued as held and retry automatically when the freeze lifts; print "held: freeze" instead of rc 13. Wait until after the 02:00 push, since the merge-queue files are frozen.

Test: with a freeze marker, mq-add of a non-fix branch leaves it held (not rejected); after the marker is removed the next merge:queue pass merges it.
