---
status: done
added: 2026-12-01
---

# quiet-agents --minutes accepts 0, empty and negative

Done: parseArgs now accepts only plain decimals above zero (7, 7.5); empty, 0, negative, hex, exponent and a missing value fall back to 15 (quiet-agents-minutes-bounds).

## Problem

`parseArgs` used `Number(...)` and only checked `Number.isFinite`, so `--minutes ''` or `--minutes=` gave 0 and `--minutes -5` gave -5. Every agent was then reported as quiet and could be stopped.

## Proposed fix

Match `/^\d+(\.\d+)?$/` and require a value above 0; otherwise use the default 15.

## Test

tests/repo/quiet-agents.test.ts "rejects zero, empty, negative, hex and exponent --minutes" (failed before with `expected +0 to be 15`).
