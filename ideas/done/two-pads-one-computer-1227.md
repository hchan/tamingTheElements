---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# A friend can join with a gamepad and the two-player hints name each player's device

## Goal

Close three gaps: the two-player controls hint lists keyboard keys to a player on a pad; a second player cannot join a fight by pad; Run is bound to the Home button, which many systems keep.

## Files

- `src/game/app/training.ts`
- `src/game/app/training-frame-data.ts`
- `src/game/app/training-moves-1227.dom.test.ts`
- `ideas/done/replays-training-new-moves-1227.md`
- `src/game/app/arcade-versus.ts`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/arcade-keys-hint-pad.dom.test.ts`
- `src/game/app/pad-hints.ts`
- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-pad.ts`
- `src/game/app/join-in-pad.dom.test.ts`
- `src/game/platform/input/pad-join.ts`
- `src/game/platform/battle-window-events.ts`
- `src/game/scenes/arena-input.ts`
- `src/ui/screens/pick-input.ts`
- `docs/qa/two-pads-hint-1227.png`
- `docs/qa/two-pads-join-prompt-1227.png`
- `docs/qa/two-pads-fight-after-join-1227.png`

## Progress

- 2026-12-27: filed.
- 2026-12-27: controls hint follows each player's device; a friend can join with Start on a free pad, picks and keeps that pad.

## Outcome

- Controls hint and first-fight card: each player reads the device they are using. Tests: `src/game/app/arcade-keys-hint-pad.dom.test.ts`.
- Join: Start on a pad Player 1 is not using opens the hero picker, that pad chooses, and it stays Player 2's pad in the next fight. Tests: `src/game/app/join-in-pad.dom.test.ts`.
- Run stays on Home, no second default: buttons 0 to 17 are all bound (17 is Bench Heal), the right stick is already the Tag 2 modifier and the assist flick, and a two-button chord would also fire each button's own action. Players can move Run to any button in Settings.
- Pictures (scripted pads in the real game): `docs/qa/two-pads-hint-1227.png`, `docs/qa/two-pads-join-prompt-1227.png`, `docs/qa/two-pads-fight-after-join-1227.png`.
- Not proven: real gamepads. A pad Player 1 first uses in a fight by pressing Start (after playing menus by mouse) gets the hero picker instead of pause; B leaves it. With a keyboard Player 1, a friend who presses another button before Player 1 presses any key is taken for Player 1.
