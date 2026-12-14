---
status: done
priority: low
added: 2026-12-14
---

# console-filter in specs batch c

## Problem

procedural-fx-shots, fx-rake-colour and fx-map-sprites (two collectors) used their own unfiltered `page.on('console', ...)`, so a transient `Failed to load resource: net::ERR_NETWORK_CHANGED` blip failed them, unlike specs using the shared filter in tests/e2e/parity/console-filter.ts.

## Proposed fix

Route each collector through the filter and keep its rule: the two error-only specs add `!isIgnoredConsoleError(text)`; fx-map-sprites (errors plus "has no frame") uses `isCollectedConsoleMessage`, which has the same rule. Assertions unchanged.

## Test

Run the three specs through the PC e2e router; eslint on the specs and `pnpm typecheck`. The filter itself is covered by tests/repo/e2e-console-filter.test.ts.
