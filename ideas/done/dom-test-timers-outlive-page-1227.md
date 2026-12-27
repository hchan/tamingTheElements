---
status: done
added: 2026-12-27
priority: high
class: bug
---
# A timer left running by a DOM test must not fail the whole run

## Problem

The Pages deploy of 2026-12-27 was blocked although all 15,317 tests passed: a `window.setTimeout` of the first-fight card fired after its test file's page had been torn down and threw "window is not defined". The one module is fixed in hint-timer-after-page-gone-1227; any other module could do the same. In the happy-dom environment `window` is the Node global and `setTimeout` and `setInterval` are Node's own, so the environment's teardown does not cancel them.

## Files

- `tests/setup/guard-timers.ts`
- `tests/setup/dom-timers.ts`
- `vitest.config.ts`
- `tests/repo/dom-timer-guard.test.ts`
- `tests/fixtures/dom-timers/vitest.config.ts`
- `tests/fixtures/dom-timers/1-leaves-timers.fixture.ts`
- `tests/fixtures/dom-timers/2-page-gone.fixture.ts`

## Acceptance

A timer left by one test file never runs once that file is done; fake timers and timers during a test behave as before; the test fails without the guard.

## Outcome

Done 2026-12-27. A setup file of the `dom` and `core` projects makes every real `setTimeout` and `setInterval` started in a file with a page do nothing after the file's last `afterAll` (a late interval also clears itself). `requestAnimationFrame` needs no guard: it is happy-dom's own and the environment teardown cancels it. Test: `tests/repo/dom-timer-guard.test.ts` (its child run reports the incident's "window is not defined" without the guard).
