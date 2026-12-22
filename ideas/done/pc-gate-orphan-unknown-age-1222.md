---
status: done
added: 2026-12-22
priority: medium
size: S
sim: no
class: bug
---

# pc:gate tick lists builder jobs with "unknown age" forever

Rows without `submittedAt` get age 0, so the pid-less orphan rule never fires. Fix: derive the submit time from the `raw-YYYYMMDD-HHMMSS-` job id (UTC).

## Outcome

Fixed: `builderJobLines` falls back to `jobIdSubmittedAt(jobId)` (tools/ci/pc-gate-orphan.ts) when `submittedAt` is missing. Test: tests/repo/pc-gate-tick-pending-builders.test.ts ("derives the age from the job id when submittedAt is missing").
