---
status: done
added: 2026-11-28
---

# Nightly collect: count and report `preview EXITED` lines

Problem: `e2e-server.ts` writes a `preview EXITED unexpectedly` line when the preview server dies, but the nightly collect job (`~/Library/Logs/dev.tte.nightly-e2e-collect.log`) never counts those lines, so a server crash shows up only if someone greps by hand.

Proposed fix: the collect step counts `preview EXITED` and `gave up` lines across the night's `e2e-server*.log` files and writes the count into the nightly status JSON and the morning report (`pnpm nightly:status`). Zero is printed too, so a clean night is visible.

Related: [e2e-connection-holding-front](../in-progress/e2e-connection-holding-front.md) (the supervisor fix, waiting on this trigger).

Acceptance: a unit test feeds a fixture log with two `preview EXITED` lines and expects `previewExited: 2` in the status JSON; `nightly:status` prints the count; the nightly dry run still passes.

Shipped: collect counts `preview EXITED`/`gave up` lines in the fetched e2e-server*.log files into `previewExited` in nightly-status.json; `nightly:status` prints it (0 too).
