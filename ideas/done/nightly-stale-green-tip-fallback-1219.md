---
status: done
added: 2026-12-19
priority: high
sim: no
---
# Nightly: stale last-green falls back to tip inside the window

Measured 2026-12-18 23:00 (dev.tte.nightly-e2e-submit.log): `nightly: skipped: target 92eee12 is 83 behind main; wait for the PC gate on main (--allow-stale overrides)`. No full e2e was submitted.

Cause (tools/ci/nightly-e2e.ts submit()): the stale-target skip returned 0 without writing a status, so nightly:status kept showing the previous night and the 00:15/01:15 submit-retry never saw a failed precheck; and the PC gate tick is frozen 22:30-07:00, so waiting for a fresher green deadlocks until morning.

Fix: in the nightly window on tier full a stale green falls back to main's tip (chooseTarget mode tip, Mac precheck) and prints one line saying so; outside the window (or other tiers) the skip stays but writes a not-run status `stale target <sha7> N behind main`. Tests: tests/repo/nightly-submit-stale-target-guard.test.ts. Doc: docs/OPTIMISTIC-CI.md.
