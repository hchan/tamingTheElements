---
status: done
priority: low
added: 2026-12-08
---
# Pin push:main hard stop above the pusher lease wait

Goal: test that MANUAL_HARD_STOP_MS (15 min) stays above PUSH_LEASE_WAIT_MS (12 min), since pusher takes Math.min of both.
