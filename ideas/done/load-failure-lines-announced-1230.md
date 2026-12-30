---
status: done
class: bug
priority: low
sim: no
size: S
added: 2026-12-30
---

# A screen reader never heard the "Could not load" lines

Objectives, Garrison and Character Details inserted their load failure line as a status region already filled, and Help and
Key Bindings inserted "This part could not load" with no live region at all. Neither is announced.

## Outcome

All five are status regions that arrive empty and are filled a moment later (`announceLater`). Test:
`src/ui/screens/load-failure-announced.dom.test.ts`.
