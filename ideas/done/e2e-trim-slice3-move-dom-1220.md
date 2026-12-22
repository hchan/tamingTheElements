---
status: done
added: 2026-12-20
priority: low
class: process
---

# e2e trim slice 3: move DOM-only checks into vitest

Owner: more fast unit/dom tests, less e2e. Moved: ability-icons-shot race to sprite asserts (new src/game/hud/hero-ability-sprites.test.ts), round-end-panel LOST case (round-result.test.ts), match-end local win/lose/draw (arcade-results-view.test.ts, arcade-versus-results.dom.test.ts), first-run-hint two tests merged into one page load (fade timer pinned in first-run-hint-card.dom.test.ts). Not moved: tutorial-hero-drill, tester-mode, tour (cover unconfirmed). The removed-assertion ledger is not on main; notes are in the commit body.

2026-12-21 (owner): full e2e accepted at under 45 min (measured 38.3 min); 30 min is a soft target. Priority lowered to low; resume only if a measured full run exceeds 45 min.

## Outcome

Shipped: 17667086c.
