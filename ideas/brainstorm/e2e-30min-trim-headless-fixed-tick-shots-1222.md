---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Trim tests/e2e/headless-fixed-tick-shots.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. tools/ci/e2e-durations.json (full run 2026-12-21) records 368 s for 13 tests in this spec. Cut its wall time by at least 15% with every test green: merge boots, in-page loops instead of per-tick round trips, fewer redundant screenshots.
