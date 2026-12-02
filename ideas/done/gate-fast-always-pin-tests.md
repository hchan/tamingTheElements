---
status: done
added: 2026-12-02
---

# gate:fast always runs tree-wide pin tests (efficiency-2026-11-23 item 3)

## Problem

gate:fast did not always run the tree-wide pin tests (efficiency-2026-11-23 item 3).

## Proposed fix

tools/ci/gate-fast.ts now always runs the tree-wide pin tests.

## Test

tests/repo/gate-fast-pins.test.ts; tests/repo/gate-fast.test.ts adjusted.
