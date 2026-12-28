---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
---
# A player whose game drops one request for a code file gets the screen or the fight without seeing an error page

## Goal

When one dynamic `import()` needed to reach a screen or a fight fails to load, try it once more before today's "Part of the game did not load" handling.

## Files

- `tools/ci/test-tiers.json`
- `src/game/platform/retry-load.ts`
- `src/game/platform/retry-load.test.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/game/app/dropped-code-file.dom.test.ts`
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
- `src/game/platform/reload-advice.ts`
- `src/ui/screens/kept-pick.ts`
- `ideas/done/loading-failures-1227.md`

## Progress

- Filed.
- Built one `retryLoad` helper, used by the lazy screens and the imports needed to start a fight.
- Ran the new browser spec on the PC.

## Outcome

A code file that cannot be fetched is asked for once more after 300 ms. A second failure behaves as before. There is no second try for errors thrown by the code itself, for stylesheets, or while the browser says it is offline. The address is not changed. A screen left mid-load still mounts and is unmounted at once, so nothing stays on the page.

Tests are in `src/game/platform/retry-load.test.ts` , `src/game/app/lazy-screen.test.ts` , `src/game/app/dropped-code-file.dom.test.ts` and `tests/e2e/dropped-code-file.spec.ts` (long gate, no `@smoke` tag).

Proven

- With the old `lazy-screen.ts` and `arcade-versus.ts`, the two dom and unit files gave 7 failed and 7 passed. With the change they all pass. The offline case fails before partly because of how the mock reports errors.
- In Chromium on the PC, one dropped request for the game code file starts the fight with no error page, and the file is requested again. A file that stays missing (404) shows "Part of the game did not load" with "Reload page". The existing battle failure spec also passed with this source.

When a stylesheet request is the one dropped

It is not retried, so the player sees what they saw before. At a fight that is the "Part of the game did not load" page with "Reload page". On a menu screen it is the "could not load. Reload the page." banner and a return to the menu. Trying again without reloading would, from reading the Vite source, open the screen without that stylesheet. This was not observed in a browser.

Not covered

Optional fight layers, sound and decoration imports, the help board, menu showcase, pad bindings section, download helper, the replay copy button, the headless board fight, the idle prefetch and dev-only hooks.

Not proven

- Firefox and Safari were not run. A browser that remembers a failed import gives the same result as before this change.
- There was no browser run of the old code.
- A dropped shared chunk that another chunk depends on was not tried in a browser.
- The effect on how the build splits chunks was not measured.
