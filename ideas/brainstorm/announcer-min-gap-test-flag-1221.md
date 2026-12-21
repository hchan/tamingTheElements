---
status: idea
added: 2026-12-21
priority: high
---

# Test-only flag for the Announcer line gap (announcer-min-gap-test-flag-1221)

The Announcer keeps 1.5 s between polite lines (`minGapMs`, default 1500, src/game/a11y/announcer.ts), so e2e specs that wait on
the live region wall-clock about 3 s per line (tests/e2e/arcade-weather.spec.ts: four polls, about 10 s of a 52 s run). Add a
`?ff`-style test-build flag (dev/test builds only) that passes a small `minGapMs`, then lower those poll waits. Keep a unit test on
the default of 1500. Also check why queued weather lines are dropped (deferring the polls lost the Sandstorm line).
