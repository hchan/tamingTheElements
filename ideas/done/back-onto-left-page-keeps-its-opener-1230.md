---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Back onto a page left for the menu still returns to where it was opened from

## Goal

After Quit to menu in a hero practice, browser Back and then leaving the practice goes to the hero picker it came from. The same
holds for the Back link on About or Key Bindings.

## Files

- src/ui/router.ts
- src/ui/return-after-reload.dom.test.ts

## Outcome

The router took the screen just left as the opener, so it overwrote what the history entry remembered with the main menu. The
entry's own record now wins. Test: `src/ui/return-after-reload.dom.test.ts` (its two "left for the menu" cases failed on the old
code). No real-browser run.
