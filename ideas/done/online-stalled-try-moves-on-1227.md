---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---
# Every Online connection attempt that hangs is given up, and the next try still gets its turn

## Goal

The ticket request has no time limit, and the wait for the server's welcome is 10 seconds, as long as the relay keeps a dropped
player's place. One attempt that hangs, instead of failing, can use up the whole window and lose the fight, or leave a player who
presses Find match waiting without an answer.

## Files

- `src/game/net/ws/attempt-limit.ts`
- `src/game/net/ws/online-client.ts`
- `src/game/net/ws/online-client-handshake.ts`
- `src/game/net/ws/online-handshake.ts`
- `src/game/net/ws/online-types.ts`
- `src/game/net/ws/online-client-handshake.test.ts`
- `src/game/net/ws/online-handshake.test.ts`
- `src/game/app/online-short-drop.dom.test.ts`
- `src/testing/net/online-client-stall.test.ts`
- `src/testing/net/fake-online-service.ts`
- `docs/ONLINE-CLIENT.md`
- `src/game/net/ws/close-failure.ts`
- `src/game/net/ws/close-failure.test.ts`
- `src/testing/net/online-client-connect.test.ts`
- `ideas/done/online-short-drop-recovers-1227.md`

## Progress

- DONE slice: each attempt is limited, an abandoned one cannot act later, and a late resume HELLO no longer ends the fight.

## Outcome

Tests: `src/testing/net/online-client-stall.test.ts` and `src/game/app/online-short-drop.dom.test.ts` ("a try that hangs",
against the real RelayCore). With the old client sources 22 of the 73 tests in the two files then holding them failed. With only the
late-HELLO rule switched off, its test failed. First-connection socket and welcome hangs and the slow connections already passed
before, through the 10 s HELLO limit.

Limits (all estimates, in `src/game/net/ws/attempt-limit.ts`): 10 s per HTTP request and per socket plus welcome outside a match,
4 s for a whole try while rejoining a match, shortened so that the last try still starts before the relay's 10 s hold ends.

Unproven and left open:

- No hosted relay or real browser was used.
- A link that needs more than 4 s for a whole try can no longer rejoin a match.
- The order of a late HELLO is only simulated; the rule that answers it is client-side. Ordering HELLOs would need a server change.
- A real clean close (1000) after an abandoned resume now gets one rejoin before the fight ends.
- If every try hangs, the failure words take about 17.5 s (arithmetic). A hung socket on a first connection still takes about 20 s.
