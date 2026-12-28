---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# A gamepad player sees pad button names in a fight and can read the story

## Goal

Fix what the gamepad-only session left (see `ideas/done/controller-whole-game-1227.md`): action bar boxes naming keyboard keys to a pad player, the story typo "power the of elements", story text hard to read on the bright picture, the join-in prompt over the result screen, and a check of rightward d-pad movement.

## Files

- `src/game/hud/action-bar-pad.ts`
- `src/game/hud/action-bar-pad.test.ts`
- `src/game/scenes/arena-input.ts`
- `src/game/scenes/arena-input-seat-labels.test.ts`
- `src/game/scenes/arena-input.test.ts`
- `src/game/scenes/arena-input-effects.test.ts`
- `src/game/scenes/arena-input-pad-loss.test.ts`
- `src/game/input/keyboard-agent.ts`
- `src/game/input/pad-walk.test.ts`
- `src/game/cinematics/text-backing.ts`
- `src/game/cinematics/scripts/call-of-the-tamer.ts`
- `src/game/cinematics/scripts/restoring-balance.ts`
- `src/game/cinematics/scripts/disturbance.ts`
- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts`
- `tests/repo/cine-copy-spacing.test.ts`
- `tests/repo/cine-scripts-a.test.ts`
- `tests/repo/cine-scripts-b.test.ts`
- `docs/legacy/KNOWN-BUGS.md`
- `docs/qa/pad-bar-labels-1227.png`
- `docs/qa/story-plate-1227.png`
- `src/game/app/first-run-hint.ts`
- `src/game/app/game-handle.ts`
- `src/game/app/pad-hints.ts`
- `src/game/app/tour-cards.ts`
- `src/game/cinematics/pad.ts`
- `src/game/app/game-handle-focus.dom.test.ts`
- `src/game/app/game-handle.test.ts`
- `src/game/app/pad-first-run.dom.test.ts`
- `docs/PARITY.md`
- `tests/repo/e2e-server.test.ts`
- `ideas/done/controller-whole-game-1227.md`
- `ideas/done/long-session-health-1227.md`

## Outcome

- The action bar boxes name pad buttons, as bound, to a player on a pad and keys to a keyboard player; each of two players keeps their own, and the last device used decides. A box no single button sends (the second Tag) has no name. Tests `src/game/scenes/arena-input-seat-labels.test.ts` and `src/game/hud/action-bar-pad.test.ts`
- The story reads "the power of the elements" and "and a chance to unravel", and The Disturbance ends with a full stop. Test `tests/repo/cine-copy-spacing.test.ts`
- Story words sit on a near-black plate. White on the plate over a pure white picture is about 8 to 1, the yellow Skip about 7.8 to 1 (computed, worst case); on the bright beach page the screenshot measures 9.29 to 1 against the brightest text-free part of the plate. Test `src/game/scenes/cinematic-pad.dom.test.ts`
- Press to join in (J) on the result screen is kept: pressing J there opens the hero pick and starts a two-player fight, seen in the real game. Existing test `src/game/app/arcade-versus-hint-mount.dom.test.ts`
- Walking right is identical, tick for tick, from the d-pad, the left stick and the D key when the foe does nothing, so nothing was changed. Test `src/game/input/pad-walk.test.ts`

Real-game pictures, scripted pad, on the PC: `docs/qa/pad-bar-labels-1227.png` and `docs/qa/story-plate-1227.png`.

Unproven. No real controller was used, so button numbering on particular hardware is untested. There is no join-in by pad: the prompt names a keyboard key. The two-player controls hint at the start of a fight still lists keyboard keys to a Player 1 on a pad. The plate hangs from the bottom edge but still dims the lower part of some pictures where the words already lay over them (the lower element icons on the beach page, the bottom of the planet on the last page). The default pad button for Run Away is Home, which some systems keep for themselves.
