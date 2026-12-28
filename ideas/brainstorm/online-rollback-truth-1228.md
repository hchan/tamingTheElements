---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Online result cards, sounds and banners stay true when a rollback re-runs ticks

## Goal
In an Online fight the game predicts the rival's keys and re-runs ticks when the real ones arrive. What the player sees and
hears, and above all the round and match result cards, must match the fight both sides agree on.

## Files
- `src/game/hud/round-result-view.ts`
- `src/game/hud/round-result.ts`
- `src/game/scenes/Arena.ts`
