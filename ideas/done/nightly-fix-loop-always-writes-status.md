---
status: done
added: 2026-12-02
---

# Nightly fix loop always writes a status

## Problem

The nightly fix loop could return on some exit paths without writing a status file.

## Proposed fix

Added tools/ci/nightly-fix-exit.ts and wired it into tools/ci/nightly-fix.ts so every exit path writes a status.

## Test

tests/repo/nightly-fix-exit.test.ts and tests/repo/nightly-fix-silent-return.test.ts (new).
