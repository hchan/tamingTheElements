---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# A new name did not reach my open game

## Goal

Changing "Your name" while my game was listed left it listed under the old name, also after a reconnect.

## Outcome

A listed game nobody is joining is closed and opened again under the new name; while the link is down the reconnect uses it. Test: `src/game/app/online-lobby-rename.dom.test.ts` (fake relay). Not covered: a game whose joiner leaves after the rename keeps the old name until reopened.
