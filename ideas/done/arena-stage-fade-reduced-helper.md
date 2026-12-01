---
status: done
added: 2026-12-01
---

# Arena stage fade: share one reduced() helper

## Problem

`src/game/scenes/Arena.ts` (about line 376) inlines `wipeReduced(...)` for the stage fade-out instead of a shared `reduced()` helper. The inline copy is scoped inside another method and can drift from the other reduced-motion checks.

## Proposed fix

Lift `reduced()` to a private method of the scene and use it in both places.

## Test

Existing Arena reduced-motion tests plus a unit or dom test that the fade-out and the other caller read the same `reduced()` result (fails if the inline copy is restored).
