---
status: done
priority: low
added: 2026-12-14
---

# console-filter in specs batch d

## Problem

chaos-halo-floors-shot, icicles-fx-shot and crimson-fire-cue-shot each collected console errors with their own unfiltered `page.on('console', ...)`. A transient `net::ERR_NETWORK_CHANGED` blip would fail them even though nothing in the game is wrong.

## Proposed fix

Route each collector through `isIgnoredConsoleError` from tests/e2e/parity/console-filter.ts. The rule stays errors only; it is not widened to "has no frame" messages. Assertions are unchanged.

## Test

Run the three specs through the PC router (`pnpm e2e -- <specs>`), plus eslint and `pnpm typecheck`. The filter itself is covered by tests/repo/e2e-console-filter.test.ts.
