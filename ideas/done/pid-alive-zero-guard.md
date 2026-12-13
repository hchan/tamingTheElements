---
status: done
added: 2026-12-13
priority: medium
---

# pid liveness helpers treat pid 0 as alive

`process.kill(0, 0)` always succeeds, so a lock or owner file with pid 0 (or a negative or NaN pid) never read as dead until its age limit.
`pidAlive` (browser-slot.ts), `pidIsAlive` (lease.ts) and `lockDead` (nightly-lock.ts) now treat anything but a positive integer as dead.
Test: tests/repo/pid-alive-zero-guard.test.ts. tick-lock.ts is left to another builder.
