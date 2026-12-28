---
status: done
added: 2026-12-28
priority: low
size: small
sim: no
---
# Closed: a Board fight on the Nexus keeps using any of the four element stages

## Goal

`docs/FUN-DESIGN.md` 2.30 says a Nexus fight uses the plain Void backdrop with no patches. The Board asks for the `void` stage,
but `boardArenaLaunch` sets no stage for it and `seedForStage` returns the seed unchanged, so the sim draws one of the four
element stages with its patches, while the Board still calls the fight a Void one. Found by reading the code, not seen in a run.

## Outcome

Closed on 2026-12-28 without a change. `src/game/scenes/board-fight-runner.ts` says on purpose that the void centre has no stage of
its own, so any stage is drawn; section 2.30 of `docs/FUN-DESIGN.md` is a paper prototype ("design only, no code"). A stage without
patches would need a sim change with new recordings for a look nobody has asked for.
