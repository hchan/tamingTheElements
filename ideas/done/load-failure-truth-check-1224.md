---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---
# What the player sees when something fails to load or the graphics stop

Check seven failure cases and fix at most the five worst real defects. Nobody should be left with a black screen, an endless
loading state or a dead button. Leftovers: [load-failure-leftovers-1224](../brainstorm/load-failure-leftovers-1224.md).

## Cases

"Seen by" says how the "did happen" column was established: code (read), test (DOM test with a fake game) or run (real browser).
A temporary Playwright spec (never committed) then ran seven cases against the built game; all seven passed.

| # | Case | Should happen | Did happen before this work | Seen by | Verdict |
| - | ---- | ------------- | --------------------------- | ------- | ------- |
| 1 | A lazy script file is gone (tab older than the deploy) | Plain words, a reload, the save kept | Menu routes, Guide and Help say "could not load. Reload the page." and return to a working page. Intro, battle, board and Training showed the browser's own message with the file address and no reload advice. The replay viewer said "Invalid replay: ...". The save is in browser storage, so a reload keeps it | code, test | Defect 1, fixed |
| 2 | A picture fails during arena start | Loading finishes, the player is told or nothing visible is missing | The loader reports `loaderror` and still completes; nothing listens, so the fight starts with Phaser's missing-texture box and nothing is said. No JSON goes through the loader | code | Leftover |
| 3 | A sound fails or cannot be decoded | The fight goes on | Sample effects are caught per sample (synth covers); a missing decoded buffer is left out of the audio manager; loading completes | code | Fine |
| 4 | Slow loading | Progress, a way out, Escape and Back work | Progress bar over the key art. Browser Back works. Escape did nothing while the arena loaded from Versus, World Tour or the intro, no on-screen way out existed, and a stalled request (no loader timeout) stayed forever | code, test | Defect 5, fixed |
| 5a | No WebGL | A message and a way back | Message without any link; in Versus no Escape either | code, test | Defect 4, fixed |
| 5b | Context lost in a fight | Said on screen; the fight waits; restored picture continues | Black canvas, nothing said, the local sim ran on unseen, for good if never restored. The menu has no WebGL canvas, so it is unaffected | code, test | Defect 3, fixed |
| 6 | Unhandled error at start-up or in the update loop | Shown; the menu is reachable | Phaser asks for the next frame only after the current one returns, so a throw froze the picture for good with nothing said; `destroy` then never ran, so the next screen kept the frozen canvas and `teardown.settled` never resolved. If the entry script fails, the static "Loading..." stays | code, test | Defect 2, fixed; entry script is a leftover |
| 7 | Network drops after the page loaded | Screens needing no server keep working | Screens already opened work. A first visit to a lazy screen says "could not load. Reload the page.", and a reload while offline cannot work (no offline support found; not verified) | code | Leftover |

## Every `import()` in `src/` and what catches a rejection

| Where | Catches |
| ----- | ------- |
| Menu routes (`app/main.ts`, `app/online-route.ts`) | `lazy-screen.ts`: notice, back to the main menu |
| Guide, Help board | their own text or notice |
| Battle, intro, board, Training, World Tour fight, Versus, online arena start | error screen or the online start message |
| Arena views (`scenes/arena-lazy-views.ts`), pan, effects, audio, menu showcase, result stills, pad-bindings section | swallowed on purpose: decoration (see `ideas/done/`); views that carry game information are a leftover |
| Replay viewer (`app/replay-viewer.ts`) | status line |
| `scenes/arena-probe.ts`, `platform/test-hook.ts` | test hooks and types only |

## Fixes

1. `boot/error-screen.ts`: a missing code file (the four browser wordings) reads "Part of the game did not load. Reload the
   page to fix it." with a Reload button; the replay viewer says the same. Test: `src/game/boot/error-screen.dom.test.ts`,
   `src/game/app/replay-viewer.dom.test.ts`.
2. `boot/game-guard.ts` (installed by `createGame`): an error in a frame or in the first scene start shows "The game stopped"
   with a way back and closes the game; `app/game-handle.ts` no longer waits on a closed game. Test:
   `src/game/boot/game-guard.dom.test.ts`.
3. Same guard: a lost context shows a notice with Reload and Back to menu; a local fight waits, an online match goes on. Test:
   `src/game/boot/game-guard.dom.test.ts`.
4. The WebGL-required page has "Back to menu". Test: `src/game/boot/error-screen.dom.test.ts`.
5. Same guard: Escape returns to the menu while the arena loads, and a "Back to menu" link appears after 4 seconds. Test:
   `src/game/boot/game-guard.dom.test.ts`.

## Outcome

All five fixed; each test above failed before its change (`src/game/boot/game-guard.dom.test.ts`,
`src/game/boot/error-screen.dom.test.ts`, `src/game/app/replay-viewer.dom.test.ts`). Seen in a real browser with the built game (seven of seven): missing
code file, error in a frame, lost and restored graphics, slow loading, no WebGL, failed sounds, failed pictures. Pictures were
looked at for lost graphics and failed pictures; the latter still shows Phaser's green missing-picture boxes (leftover, case 2).
