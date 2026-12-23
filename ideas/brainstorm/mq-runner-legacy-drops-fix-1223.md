---
status: idea
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---
# Running merge runner drops --fix rows under a freeze

Measured 2026-12-23 07:50: the live runner is the old ~/claudetmp/mq-runner.sh (pid started 12-22 23:18, no lock), not tools/ci/mq-runner.sh. It calls merge:queue with only branch and subject, so a --fix row (third tab field) is held by the freeze like any row, and it retries the head row every 120 s, so a fix row behind it never runs. The coordinator had to run merge:queue --fix by hand for fix-pc-gate-status-hermetic-1223. Fix: make the LaunchAgent and any restart path start only tools/ci/mq-runner.sh, and add a repo test that fails when a runner script outside tools/ci passes rows without the fix field (or retire the claudetmp copy to a stub that execs the repo runner).
