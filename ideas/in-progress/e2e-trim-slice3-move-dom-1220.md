---
status: in-progress
added: 2026-12-20
priority: high
class: process
---

# e2e trim slice 3: move DOM-only checks into vitest

Owner: more fast unit/dom tests, less e2e. Moved: ability-icons-shot race to sprite asserts (new src/game/hud/hero-ability-sprites.test.ts), round-end-panel LOST case (round-result.test.ts), match-end local win/lose/draw (arcade-results-view.test.ts, arcade-versus-results.dom.test.ts), first-run-hint two tests merged into one page load (fade timer pinned in first-run-hint-card.dom.test.ts). Not moved: tutorial-hero-drill, tester-mode, tour (cover unconfirmed). The removed-assertion ledger is not on main; notes are in the commit body.
