---
status: done
added: 2026-12-01
---

# versus-segment-keys-dom

## Problem

The radio-group key handler in src/ui/screens/arcade-versus.ts (arrows, Home/End, wrap-around, disabled select) had no dom test.

## Proposed fix

Add src/ui/screens/arcade-versus-segment-keys.dom.test.ts using the mount helper from arcade-versus-kit.

## Test

Four cases: arrows, Home/End, wrap-around, disabled/unrelated keys. Flipping the sign of `d` in the handler turns two of them red.
