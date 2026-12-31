---
status: done
class: bug
added: 2026-12-30
priority: medium
size: small
sim: no
---

# Choosing Space as a new key in Firefox does not press the button that takes the focus

## Goal

Firefox clicks a button on Space's keyup. A capture takes Space on its keydown and moves the focus, so the keyup would
open the capture again, or press "Move Space to ..." before the player had chosen it.

## Files

- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/key-bindings-space-capture.dom.test.ts`

## Outcome

The capture now cancels the release of a Space it took. Test: `src/ui/screens/key-bindings-space-capture.dom.test.ts`
(failed before the fix).

Not proven: no Firefox run; the keyup click is modelled, as in `src/ui/settle-presses.ts`.
