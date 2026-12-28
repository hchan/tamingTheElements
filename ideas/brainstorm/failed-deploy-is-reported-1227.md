---
status: idea
added: 2026-12-27
priority: high
size: small
sim: no
class: bug
---
# A deploy that fails after an automatic push is reported within the hour

## Goal

The push slots dispatch the Pages build and never look at how it ended. On 2026-12-27 the 23:00 slot pushed `694754f`, its deploy
stopped on one red test, and the live game stayed on the older version. It was noticed only because a session was watching that run.

- Cause of the red: `tests/repo/hook-hardening.test.ts`, the race in the push hook's watchdog. Already fixed on main with its own
  test (`push-refuses-red-pc-green-1227`); the pushed commit was older than that fix. A rerun of the job then passed.
- Gap: `slo:check` should have a `deploy` finding when the newest deploy of the pushed commit failed, or when no deploy exists an
  hour after the push. An unreadable state is reported as unknown, never as fine. It reports; it does not rerun anything.

## Files

- `tools/ci/slo-check.ts`
- `tools/ci/slo-logic.ts`
- `tools/ci/slo.json`

## Progress

- OPEN slice: the `deploy` finding with tests for passed, failed, running, missing and unreadable.
