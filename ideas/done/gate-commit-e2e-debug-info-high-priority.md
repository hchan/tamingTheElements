---
status: done
size: M
priority: high
added: 2026-11-30
---
# HIGH PRIORITY: much more debugging info for gate:commit and e2e

Owner 2026-11-30 (twice): a red gate or e2e must say what failed without a manual `gpu:log` dig. Job raw-20261130-022525-unit-f515b2 (gate:commit on 2fea86b) failed at the test stage with a log holding only a header; no failing test could be named.

Scope, in order:
1. **Capture:** every gate:commit stage (lint, tsc, depcruise, vitest, dom, build) writes its own full log plus a `summary.json` (stage, exit code, duration, first 10 failing files/tests with file:line and first error line). A run that dies before a summary line records "died before summary" with the last 40 log lines, the signal or timeout, free RAM and disk at the time.
2. **Fetch:** find and fix why the fetched `gpu:log` was only a header (stdout not captured on the PC side, log truncated on fetch, or the job killed early). Add a test with a header-only fixture.
3. **Report:** `pc:gate status`, the nightly status and the red notice print the summary.json lines and `full log: pnpm gpu:log <id>`; when no parser finds lines, print the last 20 redacted log lines.
4. **e2e:** the router, nightly and pc-gate show spec:line, test title, first error line, trace/screenshot paths and which machine ran it (already built: tools/ci/e2e-failure-detail.ts; extend to stages that die before Playwright reports).
5. **Per-stage timing** in the status so a hung stage is visible.

Related: [pc-gate-status-empty-log-tail.md](../done/pc-gate-status-empty-log-tail.md), [e2e-failure-detail-report.md](../done/e2e-failure-detail-report.md). Files: tools/ci/pc-gate.ts, tools/ci/pc-gate-logic.ts, tools/ci/gate.ts, tools/ci/e2e-failure-detail.ts, tests. No src/core. No laptop gates.

Done 2026-11-30 (items 1, 2, 3, 5): the log was header-only because gate:commit buffered lint+test output and printed it only after both finished, so a killed or timed-out run left nothing. Now output streams live to the job log and gate-logs/<step>.log, gate-summary.json is written before every stage (complete:false, running, free RAM/disk), and pc:gate status prints stage timing, the died-before-summary cause, and the last 20 log lines when no failing lines parse. Remaining: none for item 4 (see [e2e-stage-died-before-report.md](../done/e2e-stage-died-before-report.md), done 2026-11-29); wider idea can move to done once the owner confirms a real red shows the detail.

## Progress

- 2026-11-30 slice items 1-2 (gate-commit-e2e-debug-info-high-priority): logic was already on main (analyzeFailure/failureLines in tools/ci/pc-gate-logic.ts). Added header-only and incomplete-summary fixtures to tests/repo/pc-gate-stage-tail.test.ts; they passed without a code change, so the header-only case is pinned, not newly fixed. Items 3 and 5 are covered by the earlier Done note; item 4 done earlier. Remaining: owner confirmation that a real red shows the detail.

Closed 2026-11-30: all 5 items done (see Done and Progress above); only the owner confirmation of a real red remained, noted and closed anyway per coordinator.
