---
status: idea
added: 2026-11-13
sim: no
size: small
blocked-by: none
---

Status: Fight!/Start docked (2026-11-13) and the bar takes its own space (PB1, done/picker-bar-reserved-space.md). Remains: uneven hero tile label alignment and dark portraits (Ishimi, Treenoc, Cyclonius).

# QA: Versus and Play put the start button below the fold at 1280x720

Severity: medium. QA evaluator pass 2026-11-13 on main 4ddd5ca4. Screenshots: ~/claudetmp/qa/shots/route-arcade.png, route-tour.png

At 1280x720 the Fight! button on Versus is clipped at the bottom edge and the Play roster is long enough that Start is out of view. Make the primary action sticky. Hero tiles have uneven label alignment (Pax, Ishimi, Treenoc pushed right of the icon, others left) and several portraits (Ishimi, Treenoc, Cyclonius) are too dark to read.

Partly done 2026-11-13: Fight! and Start tour are docked to the bottom of the viewport. Open: tile label alignment, dark portraits.

PB1 (2026-11-15): the bar now takes its own space under one scroll region; see done/picker-bar-reserved-space.md.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27
