---
status: idea
added: 2026-12-02
---

# readMainLog guard: scan tests/ and .claude/ too

## Problem

`tests/repo/no-unchecked-readmainlog.test.ts` scans only `tools/`, so a revived unchecked `readMainLog` caller in `tests/` or `.claude/` (hooks, skill scripts) goes unnoticed and brings back the silent "0 missed" on a git failure.

## Proposed fix

Scan `tools/`, `tests/` and `.claude/` (.ts .mts .js .mjs .sh), skipping the guard test file itself, `node_modules` and `.scratch`.

## Test

A fixture planting a caller under a `tests/` subdirectory of the scratch tree is flagged by the widened scan.
