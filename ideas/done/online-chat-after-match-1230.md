---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# Chat no longer carries a line to a stranger or stays open after the opponent left

## Goal

A line half typed in the chat box stayed there when Play again found a different opponent, one Enter away from being sent to
them. On the result card, "Your opponent left." stood above a message box that still took text for nobody.

## Files

- `src/game/app/online-chat.ts`
- `src/game/app/online-quick-rematch.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-result-card-drop.dom.test.ts`
- `src/game/app/online-chat-after-match.dom.test.ts`

## Outcome

A new match with another opponent empties the box (a rematch keeps it). The result card's "opponent left" also closes the
message box with "Opponent is away", as does a link lost there before both results were in
(`src/game/app/online-result-card-drop.dom.test.ts`; Play again already worked). Test: `src/game/app/online-chat-after-match.dom.test.ts` (2 of 3 cases failed before).
Run on the mock service only.
