---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
---

# A returning player loses nothing and is never left with a broken screen after an update

## Goal

Check what a player with a save, saved replays or an open tab meets after a redeploy that raises SIM_VERSION, and fix only real faults.

## Files

- `src/game/scenes/arena-lazy-views.ts`
- `src/game/scenes/arena-lazy-views-rejection.test.ts`
- `src/game/app/returning-player.dom.test.ts`

## Progress

- Stored data made with the deployed build's own code reads in today's build.
- One fault found: match view files that fail to load were dropped without a word.
