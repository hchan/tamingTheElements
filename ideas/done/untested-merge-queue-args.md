---
status: done
priority: medium
added: 2026-12-12
---

# Unit tests for merge-queue-args

## Problem

tools/ci/merge-queue-args.ts (argument parsing, merge message, head-not-main refusal) had no unit tests.

## Proposed fix

Add tests/repo/merge-queue-args.test.ts covering every parseArgs branch (defaults, each flag, --timeout values, missing or bad values, positional count, unknown flags) plus mergeMessage and headNotMainMessage.

## Test

tests/repo/merge-queue-args.test.ts
