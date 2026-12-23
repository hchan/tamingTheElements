---
status: in-progress
priority: medium
class: process
added: 2026-12-23
---

# mq runner: dedupe held-row log lines

During a PC-gate freeze the runner logged the same held row every pass (hours of identical lines), hiding real results. Log a held row once per (row, reason) change plus a heartbeat `mq: held N rows (freeze rc=13) since <time>` at most every 30 min; real results unchanged. The hand runner ~/claudetmp/mq-runner.sh (not repo code) duplicates the loop and prints `held (freeze rc=13), retry in 120 s` every pass.
