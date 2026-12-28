---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---
# Find out whether the busiest 3v3 fight costs enough to stutter

## Goal

A live 3v3 fight with traps, swarms, damage over time, weather, Supers, assists and combat text should not cost so much per tick
or per drawn frame that a player feels a stutter. Measure the sim cost and the drawing cost, then fix real causes in the drawing
code.

## Files

- `src/game/views/`
- `src/game/scenes/every-move-draws.dom.test.ts`
