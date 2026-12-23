---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Running merge runner drops --fix rows under a freeze

Measured 2026-12-23 07:50: the live runner is the old ~/claudetmp/mq-runner.sh (pid started 12-22 23:18, no lock), not tools/ci/mq-runner.sh. It calls merge:queue with only branch and subject, so a --fix row (third tab field) is held by the freeze like any row, and it retries the head row every 120 s, so a fix row behind it never runs. The coordinator had to run merge:queue --fix by hand for fix-pc-gate-status-hermetic-1223. Fix: make the LaunchAgent and any restart path start only tools/ci/mq-runner.sh, and add a repo test that fails when a runner script outside tools/ci passes rows without the fix field (or retire the claudetmp copy to a stub that execs the repo runner).

## Outcome

Root cause on the repo side: nothing was wrong with the template, job or launcher (`dev.tte.mq-runner` is in `plannedJobs`, points at `tools/ci/mq-runner.sh`); the LaunchAgent was simply never installed (`nightly:install --check` reports it not loaded) and the claudetmp loop kept running. Fixed by pinning the single start path in `tests/repo/mq-runner-one-start-path.test.ts` (fix row under a frozen gate keeps `--fix`, docs name `tools/ci/mq-runner.sh` and no tracked file starts the claudetmp copy) and by the new "Merge runner: one start path" section in `docs/OPTIMISTIC-CI.md` with the coordinator's one-time switch steps.
