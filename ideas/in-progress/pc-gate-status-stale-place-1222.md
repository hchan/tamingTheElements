---
status: in-progress
priority: medium
size: S
sim: no
class: bug
added: 2026-12-22
---
# pc:gate status shows "queue place running (stale)" for a finished red job

`pc:gate status` printed "last submit priority top, queue place running (stale)" for a job that finished red hours earlier, so a reader takes it for a live job.

## Plan
When the status state is red or pass, print "queue place done (<state>, collected <local time>)". Keep the stored-place fallback only for a pending job with no live reading; the "(stale)" there means the stored place.
