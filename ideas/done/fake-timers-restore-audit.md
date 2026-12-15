---
status: done
added: 2026-12-15
priority: low
---
# Fake timers restored audit

A scout flagged six tests/repo files using vi.useFakeTimers without useRealTimers. Audit: all six restore (afterEach or finally), and a repo-wide scan of all 26 tracked test files found none missing. Added tests/repo/fake-timers-restored.test.ts: every tracked test file calling useFakeTimers must also call useRealTimers (allowlist empty, shrink-only).
