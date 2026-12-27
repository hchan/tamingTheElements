---
status: done
added: 2026-12-27
priority: medium
size: S
sim: no
class: bug
---
# Five browser tests failed once and passed on retry

The full browser run of 2026-12-27 (commit `4d190aa`) passed with 167 green, 0 red and 5 flaky. The PC was starved during it (load1 38 on average, 45 at most, on 12 cores).

## Files

- `src/game/boot/error-screen.ts`
- `src/game/boot/error-screen.dom.test.ts`
- `tests/e2e/support/wait.ts`
- `tests/e2e/arcade-pan.spec.ts`
- `tests/repo/wait-arena-detail.test.ts`

## Outcome

Done 2026-12-27. Two changes; three of the five have no honest code fix. On a lightly loaded PC all five passed 5 of 5 on unchanged main, so none reproduces by repeating alone.

1. `tester-mode.spec.ts` "chapter 1 -> level 5": one of the battle's lazy loads was rejected, so the game showed "Part of the game did not load". Which file is not knowable from the run: the game threw the browser's message away, and the trace exists only for the retry, which was clean. A player on a short network drop would see the same page; nothing retries by itself, the "Reload page" button is the way out. Fixed the blindness, not the failed request: the message is now kept and printed by `waitForArena`. Tests that fail without it: `src/game/boot/error-screen.dom.test.ts`, `tests/repo/wait-arena-detail.test.ts`.
2. `tutorial.spec.ts` "practice shows lesson 1": the page snapshot taken after the timeout shows the "Lesson 10" card, so the game did the right thing, later than 10 s. Each lesson restarts the arena (2-6 s each in the retry trace). Load only, no change.
3. `arcade-pan.spec.ts` "the KO punches": test bug. The camera was correct but had only had 22 frames of ease in the 30 s poll (Phaser counts a frame slower than 200 ms as 16.7 ms); zoom needs 23. The waits now count frames (`tests/e2e/arcade-pan.spec.ts`, long gate). Proof on a throwaway branch with frames slowed to about 1.4 s: the old spec failed 3 of 3 (at the zoom-back wait, same cause), the new one passed 3 of 3.
4. `arcade.spec.ts` "a hit": 60 s test timeout with two arena boots on a starved host (one "Rematch" click took 17.7 s on the retry). Load only, no change.
5. `arcade-local.spec.ts` "local Versus HUD at 960x540": the 60 s ran out while Playwright was still creating the browser context, before the test body. Load only, no change.
