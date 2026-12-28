---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Arcade fights draw their ability effects, and a fight test plays every released hero through the real drawing code

## Goal

Run computer-against-computer Arcade fights through the real Arena scene on a fake Phaser scene, covering every released hero
and every fight event, and look for thrown errors, unknown picture or sound keys, not-a-number or off-screen positions, things
left on screen and loop sounds that never stop.

## Files

- `src/game/scenes/every-move-draws.dom.test.ts`
- `src/game/views/pose-vfx.ts`
- `src/game/views/pose-vfx.test.ts`
- `src/game/views/backdrop.ts`

## Acceptance

- The test passes, runs in under about 20 s, and every fault it finds has a fix with a case that failed before it.

## Outcome

One fault: only the Classic backdrop made the `tte:mote` texture and Arcade builds no backdrop, so every wind-up glow, cast
flare, projectile trail, impact burst and dust puff drew with the engine's blank default texture. `PoseVfx` now makes the
texture itself. Tests (both failed before the fix): `src/game/scenes/every-move-draws.dom.test.ts` and
`src/game/views/pose-vfx.test.ts`. No other fault: no error, unknown key, bad position, pile-up, left listener or unstopped
made sound.

Real-game pictures of the old and the new code (Sindarosa against Fiara, Curomo against Rokcore, seven moments each) show no
harm, but also no clear difference: the glows seen there were in the old pictures too. The gain is proven by the tests only.

Not covered: the HUD scene itself, real WebGL drawing and real texture sizes, recorded audio, online rollback, two local
players, and the events these fights do not reach (the capture pair, Apocalypse, guard break, time over, patch heal, blocked
blast, resisted crowd control).
