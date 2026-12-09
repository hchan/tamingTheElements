---
status: done
added: 2026-12-08
sim: no
size: S
---

# Tag view and keys hint use the battle window event constants

`hud/tag-view.ts` dispatches the literal `'tte:tag-call'` and `app/arcade-keys-hint.ts` listens for the literal `'tte:fight-over'`. Import
`TAG_CALL_EVENT` / `FIGHT_OVER_EVENT` from `platform/battle-window-events.ts` (a leaf, so the keys hint stays clear of first-run-hint.ts). Add a dom test
that dispatching FIGHT_OVER_EVENT reveals the hint.

Shipped: both files import the constants; dom test in app/arcade-versus.dom.test.ts.
