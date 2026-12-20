---
status: done
added: 2026-12-17
priority: low
---

# pool-check-next-flag-queued-file-overlap

Goal: `pool:check --next` flags ideas sharing a file with a queued branch and prints launchable/blocked counts per reason.

Why: overlaps with queued branches are only found at claim time, wasting launches.

Acceptance: overlapping ideas show a marker naming the queued branch; the summary lists counts per blocker reason; unit test.
