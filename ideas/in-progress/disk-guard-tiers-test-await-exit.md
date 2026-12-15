---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: low
---

# Disk-guard tiers test: await child exit

The "already running" test in tests/repo/disk-guard-tick-tiers.test.ts sleeps a fixed 1500 ms after SIGTERM before removing the temp dir; the guard's EXIT trap still writes inside it. Await the child's close event (15 s bound, then SIGKILL) instead.
