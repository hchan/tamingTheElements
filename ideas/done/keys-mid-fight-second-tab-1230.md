---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# In-fight hints after a second tab rebinds keys or moves the gamepad layout

## Goal

A running fight keeps the keyboard keys it started with and takes a new gamepad layout at once. What is on screen must say
the same after another tab saves either.

## Outcome

The two-player keys hint keeps the fight's keys and follows the pad layout; the open pause screen, the first-fight card and
the Practice pad line follow the pad layout; a restarted Practice fight's lessons name its keys; Training reads held keys as
its running fight does. The join-in prompt and the pause key list already matched the fight.
Test: `src/game/app/keys-mid-fight-1230.dom.test.ts`.
