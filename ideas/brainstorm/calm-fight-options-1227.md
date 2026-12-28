---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Fights never flash the screen too fast, and Reduce motion calms every fight effect

## Goal

Effects were tuned one at a time. Nobody has measured a whole fight. Record real fights frame by frame (busiest cases: a team fight
with supers, assists, weather and a knockout) and measure how often a large part of the screen flips between bright and dark. The
usual safety limit is three flashes in any one second over a quarter of the screen. Then play the same fights with Reduce motion on
and confirm shakes, flashes, zooms and big moving effects are calm. Fix what a player would notice. A clean result is valid.

## Files

- `src/game/fx/phaser-fx-sink.ts`
- `src/game/fx/event-fx.ts`
- `src/game/fx/hazard-view.ts`

## Progress

- Not started.
