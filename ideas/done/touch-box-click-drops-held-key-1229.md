---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# A mouse click on an action box no longer lets go of the same key held on the keyboard

## Goal

Holding Guard (or another held action) on the keyboard and clicking its box sent a key-up on release, so the hero let go
while the key was still down.

## Files

- `src/game/app/touch-controls.ts`
- `src/game/app/touch-controls.dom.test.ts`
- `src/game/input/keyboard-agent.ts`

## Outcome

Confirmed by `src/game/app/touch-controls.dom.test.ts` (failed before the fix). The box now leaves a key up to the
keyboard while the player holds it there.

The same test file covers two follow-ups (each failed before its fix): tapping the key while the mouse holds the box no
longer ends the hold, and a window blur lets every box go, so a button-up that never came does not eat the next click.

Not proven: no browser run, so not shown that a browser ever loses the button-up.
