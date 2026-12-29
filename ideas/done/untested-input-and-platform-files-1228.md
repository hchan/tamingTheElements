---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A pad pulled out presses nothing

## Goal

Read the small input, storage, platform and note modules that have no test of their own, with their callers, and fix the faults
a player can see: storage blocked or full, a stored value that is not valid, a pad pulled out mid-press, a laptop waking twice,
listeners left behind, zero and maximum counts, and numbers that disagree with the simulation.

## Files

- `src/ui/pad-nav.ts`
- `src/game/platform/input/pad-hand.ts`
- `src/ui/screens/tour-splash-pad.ts`
- `src/game/cinematics/pad.ts`
- `src/game/app/bonus-stage-pause.ts`
- `src/game/app/online-pad-leave.ts`
- `src/game/app/board-pad-poll.ts`
- `src/game/scenes/Board.ts`
- the tests beside them

## Acceptance

Each fault fixed has a test that fails before its fix. A clean result is valid.

## Outcome

One fault, in the menus' pad reading (a caller of `pad-hand.ts`). It needs a second listed device (a spare pad, a wheel, a
virtual pad). When Player 1's pad was pulled out, the other one was compared with what the lost one had been holding. A held A or
B counted as let go, so the focused button was activated or the screen went back, and whatever already rested on the other
device counted as a new press, so the focus kept moving by itself. A change of pad now carries nothing over. The two tests that
failed before the fix are in `src/ui/pad-nav-pads.dom.test.ts`.

The same mistake, one memory for whichever pad is Player 1's, was then looked for in every other reader, and found in five.
`pad-hand.ts` now keeps what is remembered for each pad on its own (`createPadMemory`, `createPadRelease`, `createPadPress`), so
a press on the pad that takes over still counts. Each row's test failed before its fix.

- World Tour versus splash: A held on the pulled pad skipped the splash (`src/ui/screens/tour-splash-pad.dom.test.ts`).
- Story: A held turned a page and B held skipped the whole story (`src/game/scenes/cinematic-pad.dom.test.ts`).
- Bonus Stage: a pause button stuck on the second device opened the pause menu, or closed the one the unplugging had just
  opened (`src/game/app/bonus-stage-pad-loss.dom.test.ts`).
- Online match: the same stuck button opened the Leave prompt (`src/game/app/online-pad-leave.dom.test.ts`).
- Board: a button held on the second device counted as a new press, and a direction resting on it walked the cursor
  (`src/game/scenes/board-scene-pad.dom.test.ts`; a resting direction now waits until it changes,
  `src/game/app/board-pad-poll.test.ts`).

Checked and clean: the fight (`keyboard-agent.ts`: each side's pad is pinned, a pulled one reads as none, which clears the
memory, and another is taken up only on its own new press), `pad-join.ts`, `join-in-pad.ts`, `pick-input.ts`,
`pad-bindings-section.ts`, the tutorial and the pause menu (neither reads a pad itself).

No fault found in `key-layout.ts`, `pad-hand.ts`, `watch-stored-key.ts`, `wake-watch.ts`, `cc-dr-window.ts`, `garrison-cap.ts`,
`gave-up-note.ts`, `pad-hints.ts`, `trap-refusal.ts` or `text-color.ts`. All but the last have a test of their own or one through
a caller; `text-color.ts` is too small to be worth one.

Unproven: no real pad was unplugged in a browser; the tests stand in for the Gamepad API.
