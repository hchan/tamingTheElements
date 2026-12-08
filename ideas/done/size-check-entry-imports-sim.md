---
status: done
added: 2026-12-02
---

# size:check is not in gate:fast, so entry-chunk regressions land unseen

## Problem

ee4e66cdb (cc-dr-export-reset-ticks) made src/game/platform/cc-dr-window.ts re-export from the eager `@core` barrel,
so the menu entry statically imported the sim chunk. Only `size:check` (needs a build) catches it; gate:fast does not
run it, and the PC gate stopped earlier on a test red. Fixed in the WP size-check-entry-imports-sim (local constant again,
pinned by tests/repo/cc-dr-tracker-drift.test.ts).

## Proposed fix

Add a cheap static test: files reachable from src/game/app/main.ts (non-dynamic imports) must not import the `@core`
barrel value exports that live in sim chunks, or run `size:check` in the hourly gate:commit if not already.

## Test

A repo test that fails when cc-dr-window.ts imports from '../../core'.
