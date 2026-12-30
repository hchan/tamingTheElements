---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Play again pressed while the link is redialling still sends its search

## Goal

After an Online match whose opponent's result was not in yet (their tab in the background), Play again pressed while the result
screen's link was redialling stayed on "Looking for an opponent... 0:00" and no search was ever sent.

## Files

- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-play-again-redial.dom.test.ts`

## Outcome

Fixed: a resumed redial while the search is still unsent sends it. The "busy" answer that follows is handled by
online-early-play-again-1229. Test: `src/game/app/online-play-again-redial.dom.test.ts` (two real screens, real relay rules; the
redial case with the opponent hidden fails without the fix). No browser or live-service run.
