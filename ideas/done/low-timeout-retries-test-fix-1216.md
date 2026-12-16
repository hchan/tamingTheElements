---
status: done
added: 2026-12-16
sim: no
priority: high
---
# Remove the low test-timeout override in the e2e retries guard

tests/repo/e2e-spec-retries.test.ts line 29 used `timeout: 1` in a fixture string, which tests/repo/no-low-test-timeouts.test.ts flagged. The fixture now uses `workers: 1`; it still checks that a comment containing "retries" is not an offender.
