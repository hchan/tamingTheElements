---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# Play again whose search is lost with the link does not bring back the old match

## Goal

A link that drops while the search from Play again is on its way leaves the player searching, never back on the finished-with match.

## Files

- `src/game/net/ws/online-client.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-again-lost-join.dom.test.ts`
- `src/game/app/online-result-random.dom.test.ts`

## Outcome

The opponent dropped for good on the hero pick, the player pressed Play again, and the link dropped before the search arrived. The
service resumed the old match and sent its MATCH_START again; the screen took it as a new opponent: a hero pick with nobody on the
other side, and no search. The client now ignores that one replay, and a resumed redial sends a search the service never confirmed.
Test: `src/game/app/online-again-lost-join.dom.test.ts` (both cases failed before the fix). Seeded result-screen orderings:
`src/game/app/online-result-random.dom.test.ts`. Real relay rules over in-memory sockets only; no browser or live-service run.
