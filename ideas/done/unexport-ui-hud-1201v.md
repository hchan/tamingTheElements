---
status: done
added: 2026-12-01
---

# Unexport single-file names in the HUD

## Problem

85 names in `src/game/hud` (the idea said `src/ui/hud`, which does not exist) were exported but used by no other file in src, tests or tools.

## Fix

Dropped `export` from those 85 names (consts, types, interfaces). Each was confirmed by `git grep -w` across src, tests and tools. None is dead code: every name is used inside its own file, so nothing was deleted.

## Test

typecheck, eslint on the 30 changed files, and `vitest run src/game/hud` (676 passed).
