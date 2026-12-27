---
status: done
priority: low
added: 2026-12-24
---

# Pause check:builder submissions under high Mac load

## Problem

When Mac load1 is 28 or more, only new launches pause; new check:builder submissions still go out.

## Proposed fix

When load1 >= 28, pause new check:builder submissions too.

## Test

Unit test: with load1 28 or more the submit path refuses or waits, like the launch path.

## Outcome

check:builder refuses with exit 77 when Mac load1 is 28 or more (tools/ci/check-builder-load.ts); test: tests/repo/check-builder-load.test.ts.
