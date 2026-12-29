---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# The canvas fits test reloads once when a code file is lost on the way, the fault that left it without a canvas

## Goal

In the full run on 5809988 `tests/e2e/responsive.spec.ts` "canvas fits ..." at 1280x720 failed once waiting for `#game canvas` and
passed on retry. Find the cause from evidence, then fix the product, the test setup, or nothing.

## Outcome

Cause: a code file of the game did not load on the PC host. Not slowness, not a cold start, and not a fault a player meets on this
path. It is the fault of `arena-canvas-late-once-1228`, in a spec that fix did not cover.

- The failed attempt's page snapshot (job raw-20261229-071523-full-259008) is the load-failure page: "The game could not start",
  "Part of the game did not load. Reload the page to fix it." So an `import()` of game code had failed.
- Not slowness: in the retry the canvas was visible about 0.3 s after `goto` returned, against a 30 s wait in the first attempt.
- Not a cold start: the same worker had just passed the 800x600 canvas fits test (7.2 s) and menu test (8.1 s).
- The preview server log has one start and one stop, with no restart.
- The `?ff=arenaDemo` boot exists only in dev and test builds. The paths players use load game code with `retryLoad`.

Fix: the arena demo boot of the arena smoke test moved to `tests/e2e/support/arena-demo.ts` (`openArenaDemo`) and both canvas fits
specs use it. It loads once more only when a request of the load failed with a transient network error, and otherwise fails at once
naming the lost files. `responsive.spec.ts` and `responsive-wide.spec.ts` import the shared fixture, so a failed attempt records
the console. No timeout was raised and no assertion removed. No new e2e test: the two canvas fits cases of `responsive.spec.ts`
keep their `@smoke` tag (short gate), the wide widths stay in the long gate.

Test: `tests/repo/e2e-canvas-fits-boot.test.ts` (two cases, both fail on the old code).

Browser proof:

Before and after in one job (raw-20261229-081421-short-8af82f, temporary code, not committed): the first `phaser-config` request
was aborted once with a connection reset (Playwright cannot inject a network change), five repeats, no retries.

| Boot | Where it got to |
| --- | --- |
| old (800x600) | 0/5 booted, "waiting for locator('#game canvas')" |
| new (1280x720) | 5/5 booted after one logged reload and passed the geometry and hash checks |

The five new-boot attempts still ended red on the last assertion, `errors` being empty. The only entry was the injected
"Failed to load resource: net::ERR_CONNECTION_RESET". `collectErrors` already ignores that line for `net::ERR_NETWORK_CHANGED`,
the error seen in the earlier runs, and the filter was left as it is. So a lost request with another error code still fails the
test, and no browser run showed a whole test green after a lost request.

The committed code (d651c0c86c, no temporary drop) passed `responsive.spec.ts` once: 5/5, 16 s, job
raw-20261229-090259-short-9c1d1a.

Still unproven:

- The network error of the failed attempt itself was not recorded (no trace or console capture on a first attempt), so it is
  inferred from the error page and the earlier runs. Why the PC's network changes is not known.
- The flake was not reproduced as it happens in the full run; the drop above is made on purpose.
- Other specs that boot through `?ff=arenaDemo` or `?ff=play` are still exposed.
- Whether `retryLoad` recovers in Chromium when a file imported by the requested one is lost was not tested.

## Files

- `tests/e2e/support/arena-demo.ts`
- `tests/e2e/support/responsive-viewports.ts`
- `tests/e2e/responsive.spec.ts`
- `tests/e2e/responsive-wide.spec.ts`
- `tests/e2e/arena-smoke.spec.ts`
- `tests/repo/e2e-canvas-fits-boot.test.ts`
