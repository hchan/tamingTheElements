---
status: done
added: 2026-12-29
priority: high
class: bug
size: small
sim: no
---
# e2e-server wait report showed negative durations when the PC's clock stepped back

## Cause

A red PC gate: `tests/repo/e2e-server.test.ts` "a timed-out wait names the step, ..." got `port answers -0.4 s` and
`-0.1 s since its spawn`. Durations were differences of `Date.now()`, and the WSL wall clock stepped back (log timestamps
went from 54.822 to 54.446).

## Outcome

Durations and deadlines use `performance.now()` in `tests/repo/helpers/e2e-server-waits.ts`, the spawn helper of the test,
`tools/ci/e2e-server.ts` and `tools/ci/e2e-hold-front.ts`. Log line timestamps stay wall-clock. Test:
`tests/repo/e2e-server.test.ts` "a wall clock that steps back (WSL) gives no negative duration" (failed before the fix).
The server's and front's own deadlines have no clock-step test.
