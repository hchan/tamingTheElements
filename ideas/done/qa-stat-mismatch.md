---
status: done
added: 2026-11-13
---

# QA: picker stats do not match in-match stats

Severity: low. QA evaluator pass 2026-11-13 on main 4ddd5ca4. Screenshots: ~/claudetmp/qa/shots/hit-2.png, 2v2-0.png, route-tour.png

Sindarosa has 272 HP against Pax 765 in 1v1 (210 vs 445 in 2v2); the picker shows 'Life 100' for Sindarosa, which does not match in-match life. Players cannot predict a match from the picker, and the HP gap makes some pairings one-sided.

Shipped 2026-11-28: the picker shows the exact HUD starting life per team size (8b064ae4 "picker-life"); pinned by `src/ui/screens/hero-panel.dom.test.ts` (heroPanel Life row) and `hero-info.test.ts`.
