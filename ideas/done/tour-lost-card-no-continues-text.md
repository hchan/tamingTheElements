---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Tour defeat card: say "No continues left" when none remain

The defeat card (src/game/app/tour-cards.ts lostCard) shows "0 of 3 continues left. None left: the tour is over." and a disabled "Continue (0 left)" button. The stage card already says "No continues left" (qa-r28).

Fix: when `r.continues === 0` show "No continues left: the tour is over." and label the button "Continue". 1-3 continues text is unchanged.
