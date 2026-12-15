---
status: done
added: 2026-12-15
priority: medium
---

# Initial focus dom assertions for about, guide, race

Read the three screens. Only guide sets focus (`focusHeading` on mount: h1 gets tabindex -1 and focus); asserted in guide.dom.test.ts.

Findings (a11y gaps, nothing asserted, nothing invented):
- about.ts sets no focus on mount and restores none on unmount.
- race.ts sets no focus on mount and restores none on unmount.
Other screens use `focusHeading`; these two could adopt it.
