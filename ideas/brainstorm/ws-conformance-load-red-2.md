---
status: idea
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
