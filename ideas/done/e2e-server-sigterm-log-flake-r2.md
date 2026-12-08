---
status: done
added: 2026-12-01
sim: no
size: S
---

# e2e-server SIGTERM log flake, round 2

Test B in tests/repo/e2e-server.test.ts still misses `stop: SIGTERM` after round 1 (785470a24), PC gate:fast at base 004cc699d.

## Cause

tsx CLI launcher relaySignals: on SIGTERM waits 30 ms for the child ack, re-sends SIGTERM, then SIGKILLs. Under load the supervisor dies before logging. Fix: test spawns `node --import tsx` (no launcher). Baseline 30/30 green locally (not reproducible off the PC), after 30/30.
