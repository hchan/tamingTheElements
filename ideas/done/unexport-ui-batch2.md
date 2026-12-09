---
status: done
added: 2026-12-01
---

# Drop unused exports in src/ui/screens batch 2

## Problem

18 names in 9 src/ui/screens files were exported but referenced nowhere outside their own file (git grep -w over src, tests, tools).

## Proposed fix

Drop `export`, keep the declarations. Done; no export had to be kept.

## Test

typecheck, eslint, gate:fast.
