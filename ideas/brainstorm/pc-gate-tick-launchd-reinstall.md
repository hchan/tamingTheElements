---
status: idea
added: 2026-11-30
size: S
sim: no
---
# Reinstall the launchd pc-gate-tick job

Split from pc-channel-open-decisions (R). `dev.tte.pc-gate-tick` is uninstalled (docs/OPTIMISTIC-CI.md L121), so PC-gate collection and the overdue alarm only run when the coordinator ticks or someone runs `coord:show`. Decide whether to reinstall it (see done idea pc-gate-tick-launchd-job for the original), and if so install it, document it and add a test.

## Acceptance
Either the job is installed and documented, or the decision to stay tick-only is recorded with a reason.

## Findings
Coordinator kept tick-only collection for now (2026-11-30).
