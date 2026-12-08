---
status: done
added: 2026-12-02
---

# Split round-view.ts parts and painters (481 lines)

sim: no. size: S.

## Problem

`src/game/hud/round-view.ts` is 481 lines. It mixes the per-frame draw logic with the construction of the HUD game objects and the pip and band painters, which makes it hard to read and to test without a Phaser scene.

## Proposed fix

Move the game-object construction (`RoundParts`, `buildParts`, `makeText`, the WINS caption placement) and the two painters (`drawPips`, `fillStrips`) with their layout constants into a sibling module `round-parts.ts`. `round-view.ts` imports them and re-exports `DEPTH`, so its public exports are unchanged. No behaviour or visual change.

## Test

New `round-parts.test.ts` drives `drawPips`, `fillStrips` and the caption placement with recording fakes. A mutation in one branch (won-pip check, high-contrast colour) fails it. Existing `round-view.test.ts` and `fight-banner-layer.test.ts` pass unchanged.
