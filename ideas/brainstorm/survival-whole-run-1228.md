---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Play whole Survival runs and fix what a player would notice

## Goal

Play whole Survival runs in DOM and unit tests (carried life, streak and best, ending, a new run). Two faults found by reading:
the next fight starts by itself, so in a window that lost focus between fights it runs unwatched (no blur arrives) and ends the
run; and a run shorter than a best stored meanwhile by another tab is called "New best!".

## Files

- `src/game/scenes/arena-pause.ts`
- `src/game/scenes/arena-pause.test.ts`
- `src/game/scenes/leave-window.dom.test.ts`
- `src/game/app/arcade-survival.ts`
- `src/game/app/arcade-survival.dom.test.ts`
- `src/game/app/survival-whole-run.dom.test.ts` (new)

## Acceptance

Each fault has a test that fails before its fix; a whole-run test through the Tour screen passes.
