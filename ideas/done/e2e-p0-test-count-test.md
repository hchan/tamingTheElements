---
status: done
added: 2026-12-01
---

# e2e-p0 testCount has no direct test

## Problem

`testCount` in tools/ci/e2e-p0.ts (the "tests:" dry-run line) adds `smoke.tests` to each file's recorded test count, and a file missing from the durations data must count 0. tests/repo/e2e-p0.test.ts covers `estimateSec` but nothing pins `testCount`, so dropping the smoke term or throwing on an unknown file would go unnoticed.

## Proposed fix

Add tests/repo/e2e-p0-test-count.test.ts with synthetic `Durations` objects. No source change; `testCount` is already exported.

## Test

- empty file list returns `smoke.tests`
- a known file adds its `tests`
- an unknown file adds 0
- two files sum with the smoke term once

Mutation check: dropping the smoke term makes the test fail.
