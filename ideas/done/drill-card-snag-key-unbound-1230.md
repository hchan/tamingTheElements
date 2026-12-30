---
status: done
added: 2026-12-30
priority: low
class: bug
---

# Hero drill says "press unbound" on a Snag step

Problem: with the Snag box's own key taken by another action, the drill card read "press unbound" although C still throws the rope and the box reads "C".

## Outcome

The card names the Snag key when the box has no key of its own. Test: `src/game/app/hero-drill-steps.test.ts`.
