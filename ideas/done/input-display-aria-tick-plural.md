---
status: done
priority: low
added: 2026-12-08
---

# Input display aria-label "1 ticks"

`src/game/app/input-display.ts` builds the row aria-label as `${spoken}, ${ticks} ticks`, so a fresh 1-tick row reads "1 ticks". Use the shared
`plural` helper for "1 tick". Visible `×N` text unchanged.
