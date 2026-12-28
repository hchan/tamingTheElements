---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# The arena smoke test reloads once when a code file is lost on the way, the fault that left it without a canvas

## Goal

In the full run on f14bd4e the arena smoke spec failed once waiting for `#game canvas` and passed on retry. Find the cause from evidence, then fix the product, the test setup, or nothing.

## Outcome

Cause: a fault in the test setup on the PC host, not slowness and not a fault a player meets on this path.

- Run raw-20261228-141650-full-ba966a: the failed attempt's page snapshot is not a slow arena. It shows the heading "The game could
  not start" and "Part of the game did not load. Reload the page to fix it.", so an `import()` of game code had failed. The retry
  passed in 42.3 s. The preview server log has one start and one stop, with no restart.
- Earlier full runs (12-14, 12-18, 12-22, 12-27) have the same screen or a failed `phaser-config` import. The 12-18 trace shows seven
  script requests to the local preview failing at the same moment with `net::ERR_NETWORK_CHANGED`.
- `page.goto` was already retried on such an error, but these files are asked for after `goto` returns, and this spec did not use
  the shared fixture.
- The `?ff=arenaDemo` boot exists only in dev and test builds. The paths players use load game code with `retryLoad`.

Fix: `withLoadRetry` in `tests/e2e/support/transient-nav.ts` loads once more only when a request made during the load failed with a
transient network error, and names the lost requests otherwise. The spec uses it, imports the shared fixture, and reports the error
page at once instead of after a 30 s canvas timeout. No timeout was raised and no assertion removed. The test keeps its `@smoke` tag
(short gate).

Test: `tests/repo/e2e-transient-nav.test.ts` (three new cases). Browser proof, with the first `phaser-config` request dropped once
by a temporary `page.route` (connection reset, as Playwright cannot inject a network change), ten repeats, one worker, no retries:

| Run | Result | PC job |
| --- | --- | --- |
| before | 0/10, "waiting for locator('#game canvas')" under the same error page | raw-20261228-145431-short-80fa52 |
| after | 10/10, 14.6 to 23.7 s, each logging one reload | raw-20261228-150054-short-55d1b6 |

Still unproven:

- The network error of the f14bd4e attempt itself was not recorded (no trace or console capture on a first attempt), so it is
  inferred from the screen and the earlier runs. Why the PC's network changes is not known.
- The committed spec, with the temporary drop removed, was not run in a browser again.
- Other specs that boot through `?ff=arenaDemo` or `?ff=play` are still exposed.
- Whether `retryLoad` recovers in Chromium when a file imported by the requested one is lost was not tested.

## Files

- `tests/e2e/arena-smoke.spec.ts`
- `tests/e2e/support/transient-nav.ts`
- `tests/repo/e2e-transient-nav.test.ts`
- `ideas/done/arena-canvas-late-once-1228.md`
