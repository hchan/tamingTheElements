---
status: done
added: 2026-12-15
priority: low
---

# Unit test for e2e test-capture helpers

`recordConsole` and `attachFailureCapture` in tests/e2e/support/test.ts had no unit test. Added tests/repo/e2e-support-test-capture.test.ts with fake Page and TestInfo objects (no browser): console and pageerror lines are recorded with type, logs attach with a placeholder when empty, tte-state.json is skipped for a closed page, and a failing attach never throws. The "attach only on failure" gate lives in the Playwright fixture, not in `attachFailureCapture`, so it stays covered only by e2e.
