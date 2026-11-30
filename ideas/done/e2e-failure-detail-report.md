---
status: done
merge: 8dd87264c
size: S
added: 2026-11-30
---
# e2e failures print their cause: spec, title, first error, console/page errors, artifacts

Owner 2026-11-30: "same for e2e tests" (after asking for more gate debug info). When a router e2e run fails, the end-of-run summary (router output, `e2e-report.ts`, nightly status "Do next") must show per failed test: spec file:line, title, the first assertion or error line (redacted, 5 lines max), page console errors and page errors captured during the test, retry count and whether it passed on retry, and the paths of the trace/screenshot/video. Also print the `e2e ran on:` line and the exact rerun command. A run that ends without a reporter summary is reported as its own cause with the log tail. Test: pure formatter on a fixture Playwright JSON report (assertion fail, timeout, page error, flaky-pass). Files: tools/ci/e2e-report.ts, tools/ci/e2e-reporter.ts, tests/repo/e2e-report.test.ts (check names first). No src/core. No laptop gates; PC via the router only.
