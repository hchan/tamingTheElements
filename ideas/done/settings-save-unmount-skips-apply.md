---
status: done
added: 2026-12-13
priority: medium
---

# Settings save: leaving the screen mid-write skipped the global effects

In submitHandler (src/ui/screens/settings.ts), `if (!isAlive()) return;` after `await store.save(next)` meant that leaving the screen before the IndexedDB write finished stored the save but never ran applyUiScale, applyA11y, writeTouchLayout or applyTouchLayout (the touch layout is written only here). A double-click on Save also ran two load-then-save rounds and wrote two backup records.

What shipped: after a successful save the global effects always run; only the status text and navigateHash stay behind isAlive(). A submit while one is in flight is ignored (reset in finally). Tests in src/ui/screens/settings.dom.test.ts (both fail on main, pass now).

Unrelated, seen while running src/ui/screens: guide.dom.test.ts "Trap card" lists a new "Brine Leech" row the test does not expect (red on main).
