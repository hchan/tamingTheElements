---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
---
# Two Online players see the same fight for every hero over a poor connection

## Goal
Run two real Online sessions over a link with delay, jitter, loss, reordering and duplicates, with inputs that use Supers,
tags, partner moves, holds, blocks, traps, knockouts, round changes and the match end. Every released hero appears. Confirmed
state hashes, events and results must agree on both sides and with a straight run of the confirmed keys.

## Files
- `src/game/app/two-peer-all-heroes.test.ts`
- `ideas/done/online-sides-stay-in-step-1228.md`

## Outcome

Nothing was broken: no mismatch was found, and no production code changed.

Test: `src/game/app/two-peer-all-heroes.test.ts` (four 3v3 fights holding all 24 heroes, plus one 1v1 with no keys pressed
so the rounds end on the clock; both sessions use the app's rollback window, input delay and packet batching, and exchange
hashes every 5 ticks instead of 50). It passes, in 19.5 s of wall time at load 18.

Measured with a wider one-off version of the same harness: 23 fights (3v3, 2v2, 1v1) per run, all 24 heroes, two links
(8 % and 25 % loss with delay, jitter, repeats and reordering), dead spells of up to 1.2 s and pages that sleep and catch
up. Three seeds (69 fights) agreed on hashes every 5 ticks, command logs, winner and the events each side was shown, against a
straight run of the confirmed keys (the third run was marked failed only by the 240 s vitest timeout, at load about 200).
Rollbacks reached the full window of 8 ticks in every fight with input.

The harness is not blind: when a rollback was made to keep one state array (`arcade`) instead of restoring it, all four
fights tried reported a desync at the first checkpoint.

Read, not run: no module-level or per-fight state in the Online sim path that a rollback would fail to restore.

Not proven: no real network, browser or relay; a guard break and an Apocalypse never happened in these fights, and a
blocked blast only once; crowd control is off Online; how predicted sounds and flashes look or sound is not covered.
