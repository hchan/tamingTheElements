---
status: done
merge: ba06b0576
size: S
added: 2026-11-30
---
# pc:gate status shows why a job is red, not only the stage

Owner 2026-11-30: "is there not enough debug info?" `pc:gate status` prints only `pending sha X lastGreen Y failed lint`. Add the first failing lint file:line, tsc error lines, or failing test names (max 10 lines, redacted) from the job log into the stored status and print them in `status` and `coord:show`; include the raw job id and the `gpu:log` command. Test: pure parser on fixture logs (lint, tsc, vitest, e2e). Files: tools/ci/pc-gate.ts, tools/ci/pc-gate-logic.ts, tests/repo/pc-gate-logic.test.ts. No src/core. No laptop gates.
