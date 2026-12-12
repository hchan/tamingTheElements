---
status: in-progress
added: 2026-12-11
sim: no
size: S
priority: medium
---

# Hook Stone Husk, Grave Tusks, Bloat Slime and Gnarlroot painters into trap-paint.ts

Each painter draws only when its sim trap/owner export exists and is on, else a view-side const flag set to false (chime pattern). No behaviour change while flags are off.
