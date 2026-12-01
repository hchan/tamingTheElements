---
status: done
added: 2026-12-01
sim: no (tests/repo, tools/ci e2e-server) | size: small | blocked-by: none
---

# e2e-server SIGTERM test: "stop: SIGTERM" line missing (flake)

PC gate run 20261201-061930-unit-d1bb01 on 5c850d7 went red on one test out of 15250:
`tests/repo/e2e-server.test.ts:287` ("B: a SIGTERM to the process group (Playwright gracefulShutdown) stops cleanly, no restart").
The supervisor exited, but its log held only `start`, `build ok` and `preview started`; no `stop: SIGTERM` line.

Measured: first time in the 69 PC-gate logs on disk (1 of 69), so a flake, not a regression.
Likely causes: the SIGTERM lands before the supervisor installs its handler (the test sends it right after `preview started`), or the log write is not flushed before exit.

## Do
- Before-fix repeat baseline of this one test under load (record the count).
- Make the test wait for a "handlers installed" signal before sending SIGTERM, or make the supervisor write the stop line synchronously before exiting; whichever the baseline points at.
- After-fix repeat run; the test fails without the change where possible.
