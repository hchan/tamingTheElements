---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Play again searches even while the service still holds the last match

## Goal

After an Online match whose opponent's result was not in yet (their tab in the background), Play again ended on "The queue is
full, or you are already waiting or playing". Pressed while the result screen's link was redialling, it stayed on "Looking
for an opponent... 0:00" and no search was ever sent.

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-play-again-redial.dom.test.ts`

## Outcome

Fixed: a "busy" answer to Play again starts the search on a new connection, and a resumed redial while the search is still
unsent sends it. Test: `src/game/app/online-play-again-redial.dom.test.ts` (two real screens, real relay rules; 2 of its 3 cases
fail without the fix). No browser or live-service run.
