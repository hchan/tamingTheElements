---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# The key that opens the Online chat follows the fight's keys

## Goal

A second tab's rebind during an online fight must not change what T or Enter do while the fight keeps its starting keys.

## Outcome

The chat read the saved keys at each press, so T could attack and open the chat at once, or do neither. During a fight it
now goes by the keys the fight started with; before and after a fight, by the current ones.
Test: `src/game/app/online-chat-fight-keys-1230.dom.test.ts`.

No browser run. No fault found in the other leads: a fight action bound to T keeps the key (the Chat button still opens),
typing does not move or attack, a key released while the chat box has focus is released in the fight, and no on-screen hint
names a chat key.
