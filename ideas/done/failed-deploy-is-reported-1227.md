---
status: done
added: 2026-12-27
priority: high
size: small
sim: no
class: bug
---
# slo:check now reports a deploy that failed, hung or never started after a push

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
- `docs/OPTIMISTIC-CI.md`
- `tests/repo/slo-deploy.test.ts`
- `tests/repo/slo-check.test.ts`
- `tests/repo/slo-check-prints-exit.test.ts`
- `tests/repo/slo-check-startedat-ack-argv.test.ts`
- `ideas/done/failed-deploy-is-reported-1227.md`

## Progress

- DONE slice: the `deploy` finding with tests for passed, failed, running, stuck, missing, rerun and unreadable.

## Outcome

- `slo:check` has a `deploy` stage. Breach (exit 31) when the newest `ci.yml` run on main for the commit on origin/main finished as
  anything but success, is still unfinished after 60 minutes, or does not exist 60 minutes after the push. Unreadable gh, network or
  push time is a warn (exit 30) that says unknown. It only lists runs; `next` names the commands for the reader.
- The push time is the origin/main reflog entry. An ack of this stage holds for the acked commit only.
- Tests: `tests/repo/slo-deploy.test.ts` (all 28 failed before the change), `tests/repo/slo-table-pinned.test.ts`. The three existing
  `tests/repo/slo-check.test.ts`, `tests/repo/slo-check-prints-exit.test.ts` and `tests/repo/slo-check-startedat-ack-argv.test.ts` now
  inject the deploy reader so no fixture reaches gh.
- Not covered: a run that succeeds while its `deploy` job is skipped by the long-gate verdict reads as ok. That needs `enforce: true`
  in `tools/ci/long-gate-status.json`, which is false today.
