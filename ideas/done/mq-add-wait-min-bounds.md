---
status: done
added: 2026-12-01
---

# mq-add --wait-min unbounded

## Problem

`mq-add --wait-min` accepted any value with no bounds.

## Proposed fix

tools/ci/mq-add.ts now parses it strictly (plain decimal digits, 1..240) and exits with the usage error (rc 64) otherwise.

## Test

tests/repo/mq-add.test.ts.

Done: `--wait-min` now parses strictly (plain decimal digits, 1..MAX_WAIT_MIN = 240) and mq-add exits with the usage error (rc 64) otherwise; tests in tests/repo/mq-add.test.ts.
