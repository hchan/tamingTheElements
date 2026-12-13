---
status: done
priority: high
size: S
added: 2026-11-29
---
# e2e stages that die before Playwright reports, and nightly-status wiring

Follow-up of the gate debug-info work (see [gate-commit-e2e-debug-info-high-priority.md](gate-commit-e2e-debug-info-high-priority.md), items 4 and the nightly-status part). When an e2e stage is killed before the Playwright JSON report exists, record "died before report" with the last 20 log lines, exit-code hint, free RAM and disk, in e2e-failure-detail and show it in nightly-status and red notices. Files: tools/ci/e2e-failure-detail.ts, tools/ci/nightly-status.ts, tests under tests/repo. Test: fixture with no report and rc 137 yields the died-before-report cause.

Done 2026-11-29: `diedBeforeReport` and `exitHint` in tools/ci/e2e-failure-detail.ts (cause, exit hint, free RAM and disk, last 20 redacted log lines). The nightly collect stores it as `diedBeforeReport` in nightly-status (shown by `describeStatus`), files a red notice, and the router prints it on a red exit with no report. Tests: tests/repo/e2e-failure-detail.test.ts.
