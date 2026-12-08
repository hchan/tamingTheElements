---
status: done
added: 2026-12-01
---

# touched-specs --budget NaN accepted

## Problem

tools/ci/touched-specs.ts accepted an invalid --budget or --max-tests value (the guard is against NaN).

## Proposed fix

Reject invalid --budget/--max-tests in tools/ci/touched-specs.ts.

## Test

Extended tests/repo/touched-specs.test.ts.

Done: strict parsePositive (digits only, > 0) rejects invalid --budget/--max-tests with a usage error naming the flag.
