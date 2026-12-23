---
status: idea
priority: low
added: 2026-12-23
---

# Move move-backward and victory-still e2e checks to unit tests

## Progress

- 2026-12-23: builder claimed; mapping spec assertions to unit tests.

## Problem

tests/e2e/move-backward.spec.ts (199 s) and tests/e2e/victory-still.spec.ts (239 s) assert render logic that needs no browser.

## Proposed fix

Cover every assertion with a vitest test, then a separate slice deletes the specs.

## Test

Builder fills this in before moving the idea to done.
