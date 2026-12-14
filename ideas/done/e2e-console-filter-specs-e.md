---
status: done
priority: low
added: 2026-12-14
---

# console-filter in specs batch e

## Problem

ability-cue-shots, idle-aura-shots and floor-backgrounds collected console messages with their own unfiltered `page.on('console', ...)`, so a transient `net::ERR_NETWORK_CHANGED` blip failed them (seen in the nightly full run) while specs using the shared filter ignored it.

## Proposed fix

Route each collector through tests/e2e/parity/console-filter.ts and keep its current rule. The two error-only specs add `!isIgnoredConsoleError(text)`; floor-backgrounds (errors plus "has no frame"/"missing frame") uses `isCollectedConsoleMessage`, which is the same rule plus the ignore. Assertions unchanged.

## Test

Ran the three specs through the PC e2e router; eslint and `pnpm typecheck` on the changes. tests/repo/e2e-console-filter.test.ts already covers the filter itself.
