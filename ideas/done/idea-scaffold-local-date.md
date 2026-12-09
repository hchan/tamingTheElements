---
status: done
added: 2026-12-01
---

# Scaffolded ideas stamp the local date, not UTC

## Problem

Scaffolded ideas were stamped with the UTC date instead of the local date.

## Proposed fix

Added tools/ci/local-date.ts and used it in tools/ci/pool-check.ts, red-notices.ts and redmain-fix.ts.

## Test

tests/repo/local-date.test.ts.
