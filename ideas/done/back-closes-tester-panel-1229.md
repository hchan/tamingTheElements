---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Back with the tester options open leaves them over the next page

## Goal

Back, Forward or a typed address closes the Tester options panel.

## Files

- src/ui/tester/panel.ts
- src/ui/tester/panel-route.dom.test.ts

## Outcome

The panel is a modal on the page body and nothing closed it on navigation, so it covered the page Back arrived at. It now closes when the address changes (its own redraw keeps the address) and the new page's heading takes the keyboard. Test: `src/ui/tester/panel-route.dom.test.ts` (the Back case failed on the old code).
