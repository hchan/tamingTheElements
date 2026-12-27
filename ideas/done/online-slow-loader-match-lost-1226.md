---
status: done
class: bug
added: 2026-12-26
priority: high
---
# Wait for an online opponent who is still loading (online-slow-loader-match-lost-1226)

Found through the retry-only failure of `tests/e2e/online-p2-action-bar.spec.ts` (the match menu button vanished during the click).

## Outcome
- Cause: the 5 s stall timeout ran from the first player's own start, so a player who finished loading more than 5 s earlier got "Connection lost. The match ended with no winner." before the fight began.
- Reproduced on the PC by delaying one page's game chunk by 9 s: player 1's match ended at tick 8 and the menu button went away, the nightly's symptom.
- Fix: until the peer's first input arrives the limit is `startTimeoutTicks` (1500 = 30 s, `src/core/net/session.ts`). After that the 5 s limit is unchanged. Not sim state: SIM_VERSION, goldens and baselines are untouched.
- Test: `src/core/net/session-start-timeout.test.ts`, red on the old code.
- The spec now also passes `?stallticks=1500`, as its sibling `online-result.spec.ts` does, for stalls after the start.
- The nightly's own page state was not recovered, so that it hit this exact path is inferred from the matching symptom.
- Browser check on the PC (temporary probe, player 2's first game chunk held back, 2 runs each): with a 3 s hold the fixed build passed 2 of 2 and the old build failed 2 of 2 with "Connection lost". With no hold both passed 2 of 2. `online-p2-action-bar.spec.ts` passed 8 of 8, one worker.
- Limit of the fix: 8 s and 15 s holds still fail, because player 2 then needs 38 s or more in total to start, over the 30 s limit. Most of that is WebGL set-up (context, textures, shaders), slow once the other page is drawing. That fits two pages sharing one software renderer on the test PC; it was not measured on two real machines.
