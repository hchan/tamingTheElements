---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# An Online fight carries on when a dropped connection is back within about nine seconds

## Goal

The relay keeps a dropped player's place for 10 seconds, but a link that is gone for about seven seconds already ends the fight
with no winner. A player who is back inside the relay's window should be able to carry on, with both sides still in agreement.

## Files

- `src/game/net/ws/close-failure.ts`
- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/close-failure.test.ts`
- `src/testing/net/online-client-connect.test.ts`
- `src/game/app/online-short-drop.dom.test.ts`
- `docs/ONLINE-CLIENT.md`
- `ideas/done/online-short-drop-recovers-1227.md`

## Progress

- DONE slice: measure where the seven seconds comes from, then close the gap.

## Outcome

Test: `src/game/app/online-short-drop.dom.test.ts` (two real Online screens over the local relay rules, 2, 5, 8 and 9.5 s drops of
either player at both ends of the retry jitter, plus 11 and 12 s). On the old client the six 8 s and 9.5 s cases listed below
failed; with the fix all 18 pass, and both games equal the replay of one command log.

Cause, on the client: the retry waits are 0, 1, 2 and 4 s (up to 25 % longer with jitter) and then 4 s again. Measured try times
after the drop were 0, 1, 3, 7 and 11 s (lowest jitter) and 0, 1.25, 3.75, 8.75 and 13.75 s (highest). The last wait stepped over
the relay's 10 s grace, so a link back after 7 to 8.75 s was next tried too late. The 15 s session allowance was never reached.

Fix: in a match, a wait that would jump the grace is cut so that one try starts 400 to 500 ms before it ends. A server wait hint or
a 1006 backoff that reaches further is still waited out. Drops longer than the grace get six tries where they had five.

Failed before: 8 s at lowest jitter and 9.5 s at both, each for either player.

Not proven: no hosted relay and no real browser. The 400 ms lead is an estimate, so a slow network may miss the last try, as may a
relay that notices the drop later or earlier than the client does. A try that hangs instead of failing at once (the ticket request
has no time limit; HELLO waits 10 s) was not simulated. The half-open case (the relay never sees the close) is unchanged.
