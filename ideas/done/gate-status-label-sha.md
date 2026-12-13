---
status: done
priority: high
size: S
added: 2026-11-29
---
# pc:gate status labels each red list with its sha

`pc:gate status` prints failing tests from the last finished run but not which sha that run tested, so an old run's reds are mistaken for the current pending sha. Print "failures from <raw-id> on <sha>" above the list and the pending job id/sha. Files: tools/ci/pc-gate-logic.ts, tools/ci/pc-gate.ts, tests/repo or tests/ci pc-gate tests. Test: status with lastRun sha != pending sha shows both.
