---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# Chat said "Reconnecting..." for good after the connection was given up

## Goal

On the result card (or in a fight) a dropped link that ran out of retries left the chat box on "Reconnecting..." with nothing
being retried. A connection the service closed cleanly left the box open, taking text for nobody.

## Outcome

The client's final `closed` now tells the chat, which shuts the box with "Connection lost. Chat is closed." until a new client
attaches. Test: `src/game/app/online-chat-after-match.dom.test.ts` (both new cases failed before). Fake service only.
