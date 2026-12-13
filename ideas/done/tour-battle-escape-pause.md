---
status: done
added: 2026-12-13
priority: high
---

# World Tour: Escape in a battle pauses instead of leaving

In a World Tour battle Escape left to the main menu. `TourController.mount` adds a document keydown listener (`listenEscape`) that stays on
through `startBattle`; the pause dialog's own listener registers later (after the async battle module preload), so the Tour handler ran first,
saw `defaultPrevented` false and navigated.

Fix: `listenEscape` takes an `inBattle` callback (`this.view?.id === 'battle'`) and does nothing while a battle is shown. Escape on the cards
still goes to the main menu. Test: `src/game/app/tour.dom.test.ts` "Escape in a battle pauses instead of leaving to the menu".
