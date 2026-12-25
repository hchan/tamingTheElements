---
status: done
priority: medium
added: 2026-12-24
class: bug
sim: no
size: M
---
# Missing pictures and stuck loading screens

Finish the leftovers of [load-failure-truth-check-1224](../done/load-failure-truth-check-1224.md): a failed picture shows as a
green box, a failed entry script leaves "Loading..." for ever, no way back while the battle code downloads, and the "could not
load" notices have no Reload button and ignore being offline.

## Outcome

All four claims held on the old code.

- A picture that fails is asked once more (`scenes/Preload.ts`). Detection is "the texture is not there" after the load, because a
  picture that downloads but does not decode raises no `loaderror`. A missing picture of a fighter in the match (on the Board: of
  any hero) ends the fight with a Reload button and a way to the menu. Anything else goes on, with a plain stand-in for a sprite
  that would be a green box, and a notice. Tests: `src/game/scenes/preload-retry.dom.test.ts`,
  `src/game/boot/missing-art.test.ts`, `src/game/boot/game-guard.dom.test.ts`.
- An inline script in `index.html` turns "Loading..." into a message with a Reload button when a script does not load or throws
  early. The project has no content security policy. Test: `src/game/boot/entry-failure.dom.test.ts`.
- Every "Loading..." battle view and the intro have a Back link and take Escape until the game is on the page
  (`app/loading-back.ts`); leaving the route is what drops the late download. Tests: `src/game/app/loading-back.dom.test.ts`,
  `src/game/app/main.dom.test.ts`.
- The "Reload the page" notices, error screens and the Help board section have a Reload button, and say that the connection is
  down while the browser is offline. Tests: `src/game/app/notice-banner.dom.test.ts`, `src/game/boot/error-screen.dom.test.ts`,
  `src/ui/screens/help-board-lost.dom.test.ts`.

Seen in a real browser (temporary Playwright spec, never committed; 9 passed): each failure page, its offline wording and Reload
button, the missing-fighter page, the notice, and the Back link while loading; with nothing missing the arena draws as before.

