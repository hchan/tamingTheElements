---
status: done
added: 2026-12-16
priority: high
size: S
---
# nightly:submit cannot resubmit a cancelled full e2e inside the nightly window

Measured 2026-12-16 ~00:48: job 400e87 cancelled; `nightly:submit` refused ("target de63fb7 is 41 behind main; wait for the PC gate on main") and `pc:gate submit` refused (nightly window 22:30-07:00), so only `--allow-stale` could resubmit.

Fix: in `submit` (tools/ci/nightly-e2e.ts), when the previous status is a not-run full row and now is inside the nightly window, skip the behind-main guard (the PC gate is frozen, so no newer green can arrive). Normal first submit and outside the window keep the guard.
