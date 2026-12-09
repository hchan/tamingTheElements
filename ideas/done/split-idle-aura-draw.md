---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split idle-aura-draw out of idle-aura-view.ts

src/game/fx/idle-aura-view.ts was 443 lines (limit 500; split early). Extract the tuning tables and the three per-frame draw
passes (lines, halos, parts) into idle-aura-draw.ts with no behaviour change; the public exports of idle-aura-view.ts stay identical
via re-export. Acceptance: view under 330 lines, existing idle-aura tests pass unchanged.
