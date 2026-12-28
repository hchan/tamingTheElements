---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Fight fixes that were tested alone are checked together

## Goal
Find faults a player would notice that come from two recent fight fixes acting together (round end and next round, pause, rollback, tag or knockout mid-move, spoken reports, sounds, HUD boxes changing hero) and fix them.

## Files
- `src/game/scenes/Arena.ts`
- `src/game/hud/assist-indicator.ts`
