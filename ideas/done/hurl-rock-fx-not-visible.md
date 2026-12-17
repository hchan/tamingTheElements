---
status: done
added: 2026-11-29
size: S
---

# Hurl Rock procedural fx not visible in the real game

`tests/e2e/procedural-fx-shots.spec.ts` (procedural-fx-shots) shot Quarrak casting Hurl Rock at Pax 500 px away, 8 ticks after the cast
(`?ff=arenaDemo,arcade,roster24&p1=quarrak&foe=pax`). The cooldown shows (the cast happened) but no rock, trail or debris is drawn and Pax took no damage.

- Shoot ticks 2, 4, 8, 12, 20 to see whether the rock appears at all; compare with `quarrak-fx.ts` `hurlRock` and the procedural path in `ability-motion-view.ts` (ROCK_SPRITE).
- Check the foe distance: the projectile may need the foe in reach or a different facing.

Also from the same shots: Hoof Crash draws as a spoke fan (no flat ground ring seen at tick 5; shoot later ticks), and the Lure Orb is small at game scale.

Done: duplicate of [procedural-fx-hurl-rock-hoof-crash-visibility](../in-progress/procedural-fx-hurl-rock-hoof-crash-visibility.md) (rock enlarged, trail added; hoof ring fixed).
