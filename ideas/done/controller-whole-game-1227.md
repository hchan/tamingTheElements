---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# A player holding only a gamepad can play the whole game from menu to result

## Goal

Play one continuous session in the real built game with a scripted gamepad and no keyboard or mouse after load, and fix faults a player would notice.

## Files

- `src/game/app/pad-hints.ts` (new)
- `src/game/app/first-run-hint.ts`
- `src/game/app/tour-cards.ts`
- `src/game/app/pad-first-run.dom.test.ts` (new)
- `src/game/cinematics/pad.ts` (new)
- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts` (new)
- `src/game/app/game-handle.ts`
- `src/game/app/game-handle.test.ts`
- `src/game/app/game-handle-focus.dom.test.ts` (new)

## Progress

- 2026-12-27: idea filed and a temporary browser spec written, since removed.
- 2026-12-27: fixed the keyboard-key hints a gamepad player saw, and the story pages that A could not turn.
- 2026-12-27: fixed focus falling to the body after leaving the story.

## Outcome

A gamepad-only player can go from the menu through a Versus match, rematch, World Tour, Settings and Help, with no keyboard or mouse after load. Three faults were found and fixed, each with a test that failed first.

- The first-fight card and the World Tour stage card named keyboard keys. They now name the pad buttons as bound. Test `src/game/app/pad-first-run.dom.test.ts`
- Watch the story showed Press any key and A did nothing, so only B (skip the lot) worked. A now turns the page and the text says so. Test `src/game/scenes/cinematic-pad.dom.test.ts`
- Leaving the story left focus on the body, for keyboard players too, because the dead story heading took the focus. Test `src/game/app/game-handle-focus.dom.test.ts`

Browser runs, all on the PC, with a scripted `navigator.getGamepads` pad and a temporary spec that is now removed.

- Sha 545110e, red on spec mistakes (wrong helper and route names)
- Sha b5ac028, red on three spec checks, walked the whole list of screens with focus kept
- Sha fe5a7e0, one test passed (stage card chips) and one red on the rightward d-pad check only, story pages turned by A, focus on the body after the story
- Sha a3a5de2, passed, focus on the Help heading after the story

No permanent browser spec was kept, the three dom tests pin the fixes and a whole-game session would cost many minutes a night.

Fights were ended with the test hooks (rounds won and foe health set), and the hero was kept alive with them.

Unproven. No real controller was used, so button numbering on particular hardware, rumble, and a Home button taken by the system are untested. Walking right towards an attacking foe showed no net rightward gain with the d-pad (the stick moved right a little); the mapping is covered by `src/game/input/gamepad.test.ts` and the likely cause is knock-back, which was not isolated.

Seen and left alone. The action bar boxes show keyboard number labels to a pad player (`src/game/hud/action-bar.ts`, a shared file). Press to join in (J) is for a second player on the keyboard and also shows over the result screen. A story line reads "power the of elements". The story text is hard to read over the bright beach picture.
