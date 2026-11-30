---
status: done
size: S
added: 2026-11-30
---
# pc:gate status: show the log tail when a red job has no summary

Job raw-20261130-022525-unit-f515b2 failed at the test stage but its fetched log held only a header, and `pc:gate status` printed nothing beyond "failed test". When no parser finds failing lines, print the last 20 log lines (redacted), the stage and exit code, and "log has no test lines: the run likely died before vitest printed". Also find why the log is empty: check how `gpu:log` fetches and whether the job stdout is captured on the PC side. Files: tools/ci/pc-gate-logic.ts, tools/ci/pc-gate.ts, tests/repo/pc-gate-logic.test.ts. Test with an empty-log fixture. Owner 2026-11-30: red status must show the cause, permanently. No src/core. No laptop gates.

Done 2026-11-30: failureLines prints the no-test-lines message and the last 20 redacted lines; root cause and wider work in [gate-commit-e2e-debug-info-high-priority.md](../brainstorm/gate-commit-e2e-debug-info-high-priority.md).
