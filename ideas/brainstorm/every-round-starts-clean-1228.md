---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Nothing a player would notice should carry from one round into the next

## Goal

Play real Arcade rounds (1v1 and 3v3) through the real view and HUD modules under a stubbed Phaser,
end them by knockout, time over, double knockout and in the middle of a Super, a root, a trap, a
shot in flight, a gem buff, an assist call and a tag, and check that the next round starts clean.
Deliberate carry-over (Super meter, round wins) stays.

## Files

- `src/core/sim/systems/arcade/round.ts` (read only)
- `src/game/scenes/arena-tick-pipeline.ts`
- `src/game/hud/bench-support-wiring.ts`
- `src/game/hud/bench-support-feed.ts`
