---
status: done
added: 2026-12-29
priority: low
sim: no
class: bug
---
# Nothing said that the opponent on the hero pick was ready and waiting.

A walk through the Online screen suggested, from reading the code, that when the opponent pressed Ready first the other
player was told nothing. A DOM test on the old code showed it: the status line still read "Opponent found. Choose your
heroes, then press Ready.".

The client already had what it needed. Ready sends the heroes on the control stream (`online-quick-setup.ts`), and the
50 ms tick read them into `opponentPicked` while the screen was still on the pick. The status line now reads "Your opponent
is ready. Choose your heroes, then press Ready.". It names no hero, and it moves neither focus nor picks. A dropped link's
own line wins over it.

Second point, same walk: a search refused by the resting wait closes a hosted game and showed only the countdown. A DOM
test on the old code showed it. The wait is the service being switched off (`docs/ONLINE-PROTOCOL.md`, code `0x000B`,
which hides hosting and joining), not a penalty for leaving matches; no such penalty was found in `src/`. So the game is
still closed, and the countdown now starts with "Your open game was closed.". In the code, a tab that hosts meets the wait
when storage already holds it, as another tab of the same browser would leave it.

## Files
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-model.ts`
- `docs/ONLINE-CLIENT.md`

## Outcome
Fixed. Tests: `src/game/app/online-quick-ready-line.dom.test.ts` (all three failed on the old code) and the "search refused
by the resting wait" case in `src/game/app/online-quick-live-lobby.dom.test.ts` (failed on the old code). Not seen in a
real browser.
