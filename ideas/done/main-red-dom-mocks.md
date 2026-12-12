---
status: done
priority: high
added: 2026-12-12
---

# Fix red dom tests on main: vi.mock factories missing DASH_INVULN_FROM and STAGE_ELEMENT_LIST

## Problem

14 dom tests in main.dom.test.ts and the two tour-cards backdrop tests failed: the `@core/lazy-index` mock was empty (training-frame-data now imports DASH_INVULN_FROM from core, 3ecdb6a51 / 82bafb924) and the `../platform/splash-art` mocks lacked STAGE_ELEMENT_LIST (992a80c9a).

## Proposed fix

Spread `importOriginal()` in those three vi.mock factories; no production change.

## Test

`vitest run --project dom src/game/app`: 488 passed.
