---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A damaged or repeated message no longer breaks an Online fight

## Goal

An Online player may receive messages that are cut off, of the wrong type, repeated, late, or sent at the wrong stage (a fight
packet in the lobby, a rematch offer in a fight, a start after the end). Feed such messages through the real client modules at
each stage: connecting, lobby, waiting for the opponent, fighting, ended, rematch. Nothing may throw out of the message handler,
freeze the fight, move the game to a wrong screen, or silently change the fight. The player either plays on or sees a plain
message. Fix what a player would notice. A clean result is valid.

## Files

- `src/game/net/ws/bad-messages.test.ts`
- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/lobby-codec.ts`
- `src/game/net/ws/lobby-state.ts`
- `src/game/app/online-quick-logic.ts`
- `docs/ONLINE-CLIENT.md`
- `docs/ONLINE-PROTOCOL.md`

## Progress

- DONE slice: one table-driven test over the stages, and fixes for what it finds.

## Outcome

Test: `src/game/net/ws/bad-messages.test.ts`. It feeds every cut of each service frame, one byte too many and non-frame data at each
stage, plus whole frames that are repeated, late or at the wrong stage, through the real client (fake socket, no real service).
On the old source 6 of its 28 cases fail. Damaged frames were already handled; four faults were fixed:

- A repeated start-of-match message froze the fight.
- A result answer with a status that does not exist froze the fight.
- The opponent dropping just after Play again replaced the new search with "Your opponent left."
- In open games a repeated "created" reply brought back a cancelled game, or forgot that somebody had joined.

Unproven or unchanged: the real service was never seen sending these repeats; the Play again case is proven at the peer rule only, with
no browser run; an unasked "agreed" answer in a fight is still believed, and an unasked "disagreed" still ends the match as documented.
No fault was found in the sim's net code.
