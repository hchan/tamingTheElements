---
status: idea
added: 2026-12-28
priority: high
size: M
sim: no
---
# Keyboard focus is never lost or moved in the menus

Stability hunt for keyboard-only players: walk every menu screen, card, dialog, picker, list and result with app tests in
happy-dom and assert after each step that focus is on something useful and visible (open, close, redraw while focused,
disabled or removed control, dialog closing back to its opener, result to next step, typing not interrupted).
