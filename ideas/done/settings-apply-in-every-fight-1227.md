---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Training records dummy clips at the chosen game speed; the other fight choices already applied

## Goal

A fight-related choice made in Settings (size, game speed, damage numbers, reduce motion, high contrast, volumes, keys) behaves
the same in the replay viewer, Training and Online fights as in Versus and World Tour, except where a difference is intended.
Trace each one, and fix any that is ignored with a test that failed before the fix.

## Files

`src/game/app/training.ts`, `src/game/app/training-game-speed.dom.test.ts`

## Progress

- 2026-12-27: traced. Found one fault: Training counts clip and history ticks on the wall clock, so it ignores Game speed.
- 2026-12-27: fixed, with a unit test seen failing first; checked in a real browser on the PC.

## Outcome (2026-12-27)

One fault. Training's sim ran at the chosen game speed, but the dummy clip recorder and the input history counted one tick per
20 ms of real time, so a clip recorded at Fast or Turbo was shorter than what had been played.
Test: `src/game/app/training-game-speed.dom.test.ts` (at Fast and Turbo it gave the Normal count before the fix).

| Choice | Versus | Replay | Training | Online | Read in |
|---|---|---|---|---|---|
| Damage numbers | yes | yes | yes | yes | `src/game/scenes/Hud.ts` |
| Reduce motion | yes | yes | yes | yes | `src/game/app/main.ts`, `src/game/scenes/arena-fx.ts` |
| High contrast | yes | yes | yes | yes | `src/game/scenes/arena-fx.ts`, `src/game/scenes/Hud.ts` |
| Music and sound volume | yes | yes | yes | yes | `src/game/scenes/arena-setup.ts` |
| Key bindings | yes | takes no input | yes | yes | `src/game/scenes/arena-input.ts`, `src/game/app/training.ts` |
| Game speed | yes | 1x by design | sim yes, recorder now yes | 1x by design | `src/game/scenes/Arena.ts` |
| Size | yes | yes | arena fills its column | yes | `src/ui/styles/training-layout.css` |

- Size in Training: the wide layout sizes the arena to its column and ignores the size fraction (text still follows the text
  scale). Left as a layout choice; applying the default fraction would shrink the Training arena for everyone.
- Browser (PC, temporary spec, removed): with damage numbers off and reduce motion on, replay, Training and Online drew no
  damage number boxes and did not shake; numbers on drew them. A Turbo recording gave about 73 clip ticks per second.
- Volumes, high contrast and keys were traced in code only. Online used the in-repo relay behind request interception.
- Unchanged, separate from Settings: the recorder counts real time scaled by the speed, not sim ticks played, so on a machine
  too slow to keep up with the sim a clip is longer than what was played, at every speed.
