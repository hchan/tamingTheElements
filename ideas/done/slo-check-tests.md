---
status: done
added: 2026-12-01
---

# unit tests for tools/ci/slo-check.ts

## Problem

tools/ci/slo-check.ts main() had no tests.

## Proposed fix

Add tests for main(): exit codes, --ack and ack expiry.

## Test

Added tests/repo/slo-check.test.ts.
