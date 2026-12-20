---
status: done
class: bug
added: 2026-12-19
priority: high
---
# World Tour result, victory and bonus screens: check for page scroll at desktop sizes

The stage screen was fixed (world-tour-stage-screen-fits-viewport-1220). This ticket probed every other World Tour card with the same assertion (scrollHeight <= innerHeight, last control bottom <= innerHeight) at 1280x720, 1366x768, 1920x1080 and 1900x995.

## Outcome

- **No other World Tour screen scrolls.** Probed on old main (no CSS change) via the e2e router: resume card, Challenges card (Daily, Survival and Ladder buttons; the Survival and Ladder result lines show on this same card), defeat card, game over card, victory card, Bonus Stage and the Bonus Stage result card all pass at all four sizes. So no CSS fix was needed; the stage screen was the only one that overflowed.
- Spec `tests/e2e/tour-result-screens-fit-viewport.spec.ts` (long gate: layout, 8 tests = 4 sizes x 2) is a regression guard. It cannot be shown failing on old main, because there is nothing to fail: it passed there (cards test 4/4 and Bonus test 4/4 on the PC, shas 505f482 and e7730f9, which differ from main only by the spec). Its first versions failed on harness mistakes only (a saved lost run opens the resume card first; a Tour round has three foes), fixed in the spec.
- Screenshots (before the spec, same code as after): `.scratch/shots/before-{resume,challenges,defeat,gameover,victory,bonus,bonusresult}-<size>.png` (the worktree `.scratch/shots`; the defeat, game over and victory shots were taken on the PC and were not fetched back, the others are present).
- Not probed: the in-arena round or fight result overlay (drawn inside the Phaser canvas, so it has no page scroll to measure) and the versus-style Arcade result screen (not World Tour).
