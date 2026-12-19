---
status: done
added: 2026-12-17
sim: no
size: S
priority: medium
---

# gates-summary shows SUBMITTED, waiting for a log ending on a submit line

Evidence 2026-12-17: gates-summary printed NONE for resubmit logs that end on a "gate: submitted raw-... for <sha>" line, which means waiting in the PC queue, not dead (8 resubmit-gate processes were alive). Add a SUBMITTED state keyed on that last line plus a live process check. Test: log fixtures for submitted, red, green and dead.

## Progress
Closed 2026-12-18: no gates-summary tool exists in the repo (git grep finds none); the owner-local script it described is not repo work.
