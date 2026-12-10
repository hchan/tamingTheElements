---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Cut-in load failure leaves listeners

When a hero's cut-in texture fails to load, `go()` in src/game/fx/cutin-view.ts leaves its filecomplete listener and each later super re-queues the image. Keep one pending listener per key, remember failed keys per scene, remove pending listeners in drop.
