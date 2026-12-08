---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Pre-match lobby chat dock (client)

Goal: reuse the chat dock in the lobby and pick phase against the fake relay. Depends on lobby-02.

Shipped: src/game/app/lobby-chat-dock.ts maps lobby state to the existing chat dock (hidden alone, shown once a friend joins or a match exists, through pick and match; new match clears the log), with a dom test on the fake lobby relay.
