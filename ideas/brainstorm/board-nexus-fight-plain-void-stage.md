---
status: idea
added: 2026-12-28
priority: low
size: small
sim: yes
class: bug
---
# A Board fight on the Nexus is fought on an element stage, not the plain Void backdrop

## Goal

`docs/FUN-DESIGN.md` 2.30 says a Nexus fight uses the plain Void backdrop with no patches. The Board asks for the `void` stage,
but `boardArenaLaunch` sets no stage for it and `seedForStage` returns the seed unchanged, so the sim draws one of the four
element stages with its patches, while the Board still calls the fight a Void one. Found by reading the code, not seen in a run.

## Files

- `src/game/scenes/board-fight-runner.ts`
- `src/core` (a way to start an Arcade match with no element stage)

## Acceptance

- A fight started from the Nexus has no element patches and the Void backdrop, with a test that fails before the change.
