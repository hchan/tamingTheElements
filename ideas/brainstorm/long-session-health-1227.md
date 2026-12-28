---
status: idea
added: 2026-12-27
priority: high
size: small
sim: no
---

# The game stays healthy after about twenty fights in one tab

## Goal

Someone who plays for an hour or two without a reload sees no growth in memory, listeners, page nodes or slow frames that
they would notice, and no errors. Measured in a real browser over about twenty fights with rematches, menu visits and hero
and arena changes.

## Files

- `ideas/brainstorm/long-session-health-1227.md`

## Progress

- Read the earlier checks `ideas/done/long-session-truth-check-1224.md`, `ideas/done/long-session-leftovers-1224.md`,
  `tests/e2e/battle-teardown.spec.ts` and the teardown paths.
- Ran a temporary long-gate measurement on the PC (software graphics, 640x360): rematches, menu visits, hero, stage and
  team-size changes in one page. It was removed afterwards; the last version with it is commit d268c8bf83.

## Outcome

No fault a player would notice; no game code changed. Run 4 (`e2e ran on: PC`, job raw-20261228-044157-short-055f5b)
reached 18 of 20 fights before the spec's own time cap. Fight 5 against fight 17 (both rematches of the same pick):

| measure (at rest after the results) | fight 5 | fight 17 |
|---|---|---|
| JS heap, MB | 15.27 | 17.71 |
| DOM nodes | 2206 | 2242 |
| event listeners | 248 | 262 |
| textures in the fight | 266 | 266 |
| Phaser sounds in the fight | 0 | 0 |
| Phaser games still in memory | 1 | 1 |
| audio contexts alive / audio nodes | 2 / 17 | 2 / 17 |
| intervals / timeouts | 1 / 0 | 1 / 0 |
| page errors | 0 | 0 |

- Heap and node steps came with heroes and team sizes seen for the first time and stayed flat on rematches.
- `document.visibilitychange` gains exactly one listener per fight. That is Phaser's own, already declined in
  `ideas/done/long-session-leftovers-1224.md`; the finished games themselves are collected.
- Fight 14 stopped two earlier runs. It was the measurement's finishing blow, not the game: it put the foe 600 px from
  Rokcore, beyond the super's rings, with the live loop paused by the test hook. The same pick stuck in the same way as
  the first fight of a fresh page and as the fourteenth fight (foe 1/560, sim tick still advancing under `step`, 19-20 s
  on the clock). Left alone it ended by itself: on time in the fourteenth fight (victory 2-0), by the computer knocking
  out the idle player in the fresh one (defeat 1-2). Job raw-20261228-045313-short-5177ee.

Not proven: fights 19 and 20 and anything past them; frame rate and GPU memory on real graphics (software frame times
were too noisy, median 17-50 ms with no trend); sound while audible; online matches. A rematch took 7-13 s to show the
arena against 5 s for the first fight on the PC, with no upward trend; the cause was not looked into.
