---
status: done
added: 2026-12-28
priority: medium
size: M
sim: no
class: bug
---

# The story survives random play, and an unsaved fight is kept when the player fights on

## Goal

A seeded random walk plays the story (Garrison, Battleground, Portal, Practice, Objectives, chapters 1 to 5, Snags, losses, leaving, reloads, export and import, a new save, a refused or full database) and checks what is stored and shown against a small model after each step.

## Acceptance

- Each fault found has a fix and a test that fails without it.
- A short seeded walk is committed, takes under 8 s on an idle machine, reaches the ending and fails if it stops reaching fights.

## Files

- `src/game/app/story-walk.dom.test.ts`
- `src/game/app/story-walk-kit.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/flow-retry-save.dom.test.ts`

## Outcome

One fault, found by reading the results path while building the walk (long walk seeds 2 and 3 also fail on the old code): after "Could not save progress", starting another fight dropped the unsaved one, XP and Snags included. The next fight is now saved on top of it. Neither that nor "Retry saving" adds it to another game started or imported in between. Test: `src/game/app/flow-retry-save.dom.test.ts`.

The walk is `src/game/app/story-walk.dom.test.ts` (longer hunts with STORY_SEEDS, STORY_STEPS, STORY_FIRST). Not modelled: the fight itself, a second tab, and an import while a fight is unsaved.
