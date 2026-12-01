---
status: idea
added: 2026-12-01
---

# BenchRowView is exported but unused outside bench-panel.ts

## Problem

src/ui/tester/bench-panel.ts: the exported type `BenchRowView` is not used outside the file.

## Proposed fix

Drop the `export`.

## Test

Typecheck stays green.
