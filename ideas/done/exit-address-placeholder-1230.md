---
status: done
added: 2026-12-30
priority: low
sim: no
class: bug
---
# The #exit address opened an empty "Exit" page

A leftover of the legacy desktop build, where Exit closed the window (the item was hidden in browsers). Nothing in the port links there.

## Outcome

The `exit` route is removed, so `#exit` shows the main menu like any unknown address. Test: `src/ui/return-to.dom.test.ts`.
