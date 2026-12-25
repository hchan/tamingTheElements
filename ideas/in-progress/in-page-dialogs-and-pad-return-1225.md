---
status: in-progress
priority: medium
added: 2026-12-24
class: bug
sim: no
size: M
---

# In-page dialogs instead of browser alert/confirm, and a gamepad that comes back keeps working

## Problem

Items 6, 10, 14 and 15 of `ideas/brainstorm/gamepad-screens-leftovers-1224.md`:

- The Garrison and Settings import use the browser's alert and confirm boxes, which a gamepad cannot answer and which look foreign.
- A pad that comes back under a different index is not picked up again in the same fight or picker.
- The menu keys take the first visible modal, not the topmost one.
- The LB/RB hint on the Versus page is hidden when playing the computer.

## Plan

One small shared in-page dialog; a shared seat table so a returning pad goes to its own player; the topmost modal; a gamepad line
shown against the computer. Each with a test that fails without it.
