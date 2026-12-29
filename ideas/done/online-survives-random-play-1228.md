---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Online matches survive seeded random play on a bad network, and every press made while waiting reaches both players

## Why

Hunt for faults that long random two-player matches could show: two different results, a lost or doubled press, a hang, a queue that grows, or a leaver who leaves more or less than one result.

## Outcome

One real bug, fixed. While a session waited for the other player, two quick taps of one button (or letting go of a held button and pressing it again) reached the sim as one long hold. The online step now owes each press until the session takes a command, two staying two, and the direction held when a kept press was made goes with it until that press is shown. Test: `src/game/app/online-press-stall.test.ts`.

Seeded random matches to their natural end (team sizes 1, 2 and 3, released heroes, the real keyboard path, frame rates from 9 to 144 a second, hidden-tab pauses, delay, jitter, loss, duplicates, reordering and dead spells) and random leavers ended with one result each: `src/game/app/online-random-play.test.ts`. A longer hunt runs with `TTE_RANDOM_SEEDS`.

Kept as designed: a direction alone pressed during a wait is not kept (so a double-tap dash made wholly inside a wait is lost), and at most two presses of one button are owed.

## Files

- `src/game/input/press-queue.ts`
- `src/game/scenes/arena-online-step.ts`
- `src/game/scenes/arena-online-step.test.ts`
- `src/game/app/online-press-stall.test.ts`
- `src/game/app/online-random-play.test.ts`
- `ideas/done/online-survives-random-play-1228.md`
