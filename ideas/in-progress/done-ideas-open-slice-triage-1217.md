---
status: in-progress
added: 2026-12-17
priority: medium
size: M
sim: no
---
# Triage of ideas/done files with an OPEN slice bullet (2026-12-17)

The shrink-only allow-list in `tests/repo/done-ideas-no-open-slice.test.ts` held 40 files.

- DONE slice: all 40 triaged. 37 were truly open and moved back to ideas/in-progress with `idea:move`; 3 reworded (careful-cleanup-of-4060-files DONE, dynamic-weather-during-match DROPPED, efficiency-2026-11-22 DROPPED). The allow-list is now empty.
- Follow-up: each reopened idea needs its own owner (many are blocked on the PC or on the sim hold); the in-progress folder grew by 37.
