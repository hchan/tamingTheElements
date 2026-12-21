---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# e2e 30 min trim: weather-d5-badge spec

Goal: tests/e2e/weather-d5-badge.spec.ts took 129 s in the last recorded full run (tools/ci/e2e-durations.json, stale Dec 2 numbers). Cut its wall time by at least 40 % without losing coverage of any product behaviour that has no unit test: drop per-iteration frame waits in the search loops, share boot work, and keep every badge assertion. Part of the owner's top goal of a full e2e run of 30 minutes or less.
