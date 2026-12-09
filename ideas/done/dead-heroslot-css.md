---
status: done
sim: no
size: S
added: 2026-12-08
---

# Dead heroSlot CSS

Remove CSS left behind by the team-stack rewire: `.heroSlotLabel` (08-hero-panel.css), `.heroSlot.heroSlotEmpty` and `button.menuButton.heroSlotClear` (11-picker-layout.css). `.rosterSlot.heroSlotEmpty` stays (live in team-stack.ts). The repo css test drops the `.heroSlotLabel` case and asserts the dead selectors are gone.
