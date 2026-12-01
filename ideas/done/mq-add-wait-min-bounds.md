---
status: done
added: 2026-12-01
---

# mq-add --wait-min unbounded

## Problem

TODO

## Proposed fix

TODO

## Test

TODO

Done: `--wait-min` now parses strictly (plain decimal digits, 1..MAX_WAIT_MIN = 240) and mq-add exits with the usage error (rc 64) otherwise; tests in tests/repo/mq-add.test.ts.
