---
status: done
added: 2026-12-11
sim: no
size: S
priority: medium
---

# Hook Stone Husk, Grave Tusks, Bloat Slime and Gnarlroot painters into trap-paint.ts

Each painter draws only when its sim trap/owner export exists and is on, else a view-side const flag set to false (chime pattern). No behaviour change while flags are off.

Done (2026-12-12): merge 8ef705668 (Merge signature trap painters hook-up) hooked the painters into paintTrap in src/game/fx/trap-paint.ts. Follow-up: [trap-flags-core-export](../brainstorm/trap-flags-core-export.md).
