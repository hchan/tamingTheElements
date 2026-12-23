---
status: done
priority: medium
class: process
added: 2026-12-23
---

# mq runner: dedupe held-row log lines

During a PC-gate freeze the runner logged the same held row every pass (hours of identical lines), hiding real results. Log a held row once per (row, reason) change plus a heartbeat `mq: held N rows (freeze rc=13) since <time>` at most every 30 min; real results unchanged. The hand runner ~/claudetmp/mq-runner.sh (not repo code) duplicates the loop and prints `held (freeze rc=13), retry in 120 s` every pass.

## Outcome

Done. `tools/ci/mq-held-log.ts` is wired into `tools/ci/mq-runner.ts`: a held row (rc 6, 13, 17) logs once per state change plus a 30 min `mq: held N rows (...) since <time>` heartbeat. Test: tests/repo/mq-held-log-dedupe.test.ts. The hand runner ~/claudetmp/mq-runner.sh still has the old per-pass line (not repo code).
