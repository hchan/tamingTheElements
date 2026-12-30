---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Escape on the story does not replay it

## Goal

Escape while "Watch the story" plays skips it once and lands on the page before it.

## Files

- src/game/scenes/Cinematic.ts
- src/game/app/story-escape.dom.test.ts

## Outcome

Both the menu keys and the story handled Escape: opened from Help it went to Help and then stepped back into the story, which played again. The story now takes the key first and marks it handled. Test: `src/game/app/story-escape.dom.test.ts` (both cases failed on the old code).
