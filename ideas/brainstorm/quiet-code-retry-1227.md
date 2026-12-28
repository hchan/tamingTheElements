---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
---
# A player whose game drops one request for a code file gets the screen or the fight without seeing an error page

## Goal

When one dynamic `import()` needed to reach a screen or a fight fails to load, try it once more before today's "Part of the game did not load" handling.

## Files

- `src/game/platform/retry-load.ts`
- `src/game/platform/retry-load.test.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/game/app/arcade-versus.ts`
- `src/game/app/tour-preload.ts`
- `src/game/app/board-open.ts`
- `src/game/app/online-arena.ts`
- `src/game/app/training.ts`
- `src/game/app/tutorial.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/flow-helpers.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/scenes/board-fight-runner.ts`
- `src/ui/screens/guide-lazy.ts`
- `tests/e2e/dropped-code-file.spec.ts`
- `tools/ci/e2e-durations.json`

## Progress

- Filed.

## Outcome

Open.
