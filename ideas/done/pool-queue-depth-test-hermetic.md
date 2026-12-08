---
status: done
added: 2026-12-02
---

# pool-queue-depth test ignores the local target file

## Problem

The pool-queue-depth `--target` test was influenced by the local target file.

## Proposed fix

A small edit to tests/repo/pool-queue-depth.test.ts (3 lines) makes the test hermetic.

## Test

tests/repo/pool-queue-depth.test.ts.
