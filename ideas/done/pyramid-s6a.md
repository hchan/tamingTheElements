---
status: done
added: 2026-12-01
---

# pyramid-s6a

## Problem

Two a-m e2e tests (cinematic Enter and grouped-bar 800x450) asserted things that unit tests can cover.

## Proposed fix

Moved those assertions out of tests/e2e/cinematic-keys.spec.ts and tests/e2e/action-bar-groups.spec.ts into unit tests (the unit test file names are not recorded here).

## Test

The slimmed e2e specs tests/e2e/cinematic-keys.spec.ts and action-bar-groups.spec.ts.
