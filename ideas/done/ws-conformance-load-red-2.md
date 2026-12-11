---
status: done
added: 2026-12-11
sim: no
priority: high
---

# ws conformance load red, second time (the 30 s wait did not fix it)

PC gate job `raw-20261211-142144-unit-ce1c5e` (main aae17e1, 2026-12-11 07:21 local) failed the unit `test` stage (274.4 s, 1 failed of 23442 tests):
`src/testing/net/ws-int/conformance-ws.int.test.ts` "passes the whole suite over real sockets (remote-only cases skip)..." at line 48,
`expect(j.report.failed).toBe(0)`. All other stages passed (lint, typecheck, depcruise, test:dom, test:legacy, build, size:check).
The same test also failed the 04:27 run (`raw-20261211-042758-unit-8cbae4`), which [ws-conformance-load-red](../done/ws-conformance-load-red.md)
"fixed" by raising the runner wait to 30000 ms. That fix is in main (aae17e1 includes it), so the cause is not only the wait length.

Measured: the file passes alone on the Mac (10 of 10 tests, 5.1 s) and failed under the full 1925-file parallel run on the PC, twice.

Goal: find which conformance case fails under load (run the file while the machine is busy, e.g. beside a full `pnpm test`, and print the failing
case names from `r.out`), then fix the cause: a wall-clock pacing or rate-limit case, a settle that is too short, or shared state. If the case
cannot be made load-proof, make the test deterministic (virtual clock) or remove it (owner: flaky tests are fixed or removed).

Acceptance: a test or measurement that fails before the change under load and passes after; repeat runs before and after (a spec that also
passes without the fix proves nothing); `pnpm gate:fast`; then a PC gate run (via the router, PC only) on merged main with this file green.

Files: `src/testing/net/ws-int/conformance-ws.int.test.ts`, `conformance-ws-adapter.ts`, `constants.ts` (all under `src/testing`, not `src/core`).

## Result (2026-12-11)

Cause: the runner sends frames from two sockets back to back (`hash.consumed`: RESULT from a then b, `queue.leave`: QUEUE_LEAVE from a then
QUEUE_JOIN from b) and `send` returned once the frame was written locally, not once the server had it. A starved worker lets the two frames
reach the server in the other order: `hash.consumed` got `status: expected 0, got 1`, `queue.leave` timed out waiting for QUEUE_STATE. It is
not the wait length (so the 30000 ms fix could not help) and not a clock (the server clock is virtual).

Fix: `WsConformanceDeps.afterSend` (adapter), which the local test uses to wait until the server received and handled the frame
(`WsServer.settled`); remote runs leave it out. The failing case messages now print in the test's assertion.

Measured (Mac): not reproducible by CPU load alone (8 runs beside 28 busy loops, 12 runs beside a full `pnpm test`, 150 repeats of four cases: all green).
With a deterministic 15 ms lag on every second client frame (new test in the file): before the fix 5 of 5 runs red (those two cases), after 5 of 5 green.
