---
status: done
added: 2026-12-01
---

# BenchRowView is exported but unused outside bench-panel.ts

## Problem

src/ui/tester/bench-panel.ts: the exported type `BenchRowView` is not used outside the file.

## Proposed fix

Drop the `export`.

## Test

Typecheck stays green.

## Result

Already done on main (see unexport-ui-bench-1201u): BenchRowView is not exported and git grep finds no importer. No source change.
