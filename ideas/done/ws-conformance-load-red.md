---
status: done
added: 2026-12-10
priority: high
---

# ws conformance load red

PC gate job `raw-20261211-042758-unit-8cbae4` (main aca472f) failed `src/testing/net/ws-int/conformance-ws.int.test.ts` "passes the whole suite over
real sockets" at `expect(j.report.failed).toBe(0)` (received 2). The file passes alone; the case took 5.4 s inside a 243 s, 1924-file unit run.

Cause: the log names no case, but the runner's `--timeout-ms 3000` wait for an expected frame (also the connect and ticket timeout) is real
wall-clock time, and a worker starved by the full suite let two waits expire.

Fix: the test's wait is now 30000 ms (`FAST` in [the test](../../src/testing/net/ws-int/conformance-ws.int.test.ts)). A wait only costs its full
length when a case fails, the settle stays 30 ms, and `failed === 0` is unchanged.

Evidence: the file run 5 times alone, then `pnpm gate:fast`, in the fix worktree (see the commit report).
