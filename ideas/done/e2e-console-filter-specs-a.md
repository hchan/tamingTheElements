---
status: done
priority: medium
added: 2026-12-14
---

# console-filter in specs batch a

## Problem

fx-hurl-hoof-visibility, smoke and sprite-sheets collected console errors with their own unfiltered `page.on('console', ...)`, so a transient `Failed to load resource: net::ERR_NETWORK_CHANGED` failed them (fx-hurl-hoof-visibility was red on a nightly run).

## Proposed fix

Route each collector through tests/e2e/parity/console-filter.ts: smoke and sprite-sheets use `isCollectedConsoleMessage` (same error / "has no frame" rule as before); fx-hurl-hoof-visibility keeps its error-only rule and adds `!isIgnoredConsoleError`. Assertions unchanged.

## Test

`pnpm e2e -- tests/e2e/fx-hurl-hoof-visibility.spec.ts tests/e2e/smoke.spec.ts tests/e2e/sprite-sheets.spec.ts` on the PC; the filter itself is pinned by tests/repo/e2e-console-filter.test.ts (separate WP).
