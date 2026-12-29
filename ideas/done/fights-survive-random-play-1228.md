---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: qa
---
# Seeded random fights show, say and play only what the fight holds

## Goal

Play seeded random 1v1, 2v2 and 3v3 fights (random heroes, stage, held and tapped commands, frame lengths, pauses, lost focus)
through the real Arena and Hud scenes on the fake Phaser scene, and hold what is shown, said and played against the sim after
every drawn frame.

## Files

- `src/game/scenes/random-fight.dom.test.ts`
- `src/game/scenes/random-fight-testkit.ts`
- `src/game/scenes/random-fight-checks-testkit.ts`
- `tests/repo/no-orphan-game-modules.test.ts`

## Acceptance

- Two seeds run in the normal dom tests (23 to 28 s measured on a loaded 14-core Mac); more run with `FIGHT_SEEDS`,
  `FIGHT_FRAMES` and `FIGHT_LOG=1`.
- Every real fault found has a fix with a case that fails without it.

## Outcome

No real fault found in 66 fights (seeds 1 to 66, over 250,000 drawn frames): no thrown error, bad number, bad word, unknown
sound, disagreement with the sim, pile-up, leftover listener or sound, and every match reached its end. Every first report was
the kit's own doing: a fake scene object answering a function for a missing field, a constant read from the wrong module, a
listener added once by a view mounted late, the low health warning (polled by drawn frame) and the weather tag's `-17%`.
Test: `src/game/scenes/random-fight.dom.test.ts`.

Not covered: real WebGL drawing and texture sizes, recorded audio, online and rollback, gamepad and touch, the menus, window
resize, and the events these fights never reached (the capture pair, guard break, patch heal, blocked blast, Apocalypse).
