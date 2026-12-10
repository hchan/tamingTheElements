---
status: done
added: 2026-12-08
sim: no
size: S
---
In src/game/fx/cleanse-view.ts replace the `as unknown as { element: number }` cast with a plain index-signature read `e['element'] ?? 0`; add a test that an element-2 cleanse event still starts the effect.
