---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A pad pulled out presses nothing in the menus

## Goal

Read the small input, storage, platform and note modules that have no test of their own, with their callers, and fix the faults
a player can see: storage blocked or full, a stored value that is not valid, a pad pulled out mid-press, a laptop waking twice,
listeners left behind, zero and maximum counts, and numbers that disagree with the simulation.

## Files

- `src/ui/pad-nav.ts`
- `src/ui/pad-nav-pads.dom.test.ts`

## Acceptance

Each fault fixed has a test that fails before its fix. A clean result is valid.

## Outcome

One fault, in the menus' pad reading (a caller of `pad-hand.ts`). It needs a second listed device (a spare pad, a wheel, a
virtual pad). When Player 1's pad was pulled out, the other one was compared with what the lost one had been holding. A held A or
B counted as let go, so the focused button was activated or the screen went back, and whatever already rested on the other
device counted as a new press, so the focus kept moving by itself. A change of pad now carries nothing over. The two tests that
failed before the fix are in `src/ui/pad-nav-pads.dom.test.ts`.

No fault found in `key-layout.ts`, `pad-hand.ts`, `watch-stored-key.ts`, `wake-watch.ts`, `cc-dr-window.ts`, `garrison-cap.ts`,
`gave-up-note.ts`, `pad-hints.ts`, `trap-refusal.ts` or `text-color.ts`. All but the last have a test of their own or one through
a caller; `text-color.ts` is too small to be worth one.

Unproven: no real pad was unplugged in a browser; the tests stand in for the Gamepad API.
