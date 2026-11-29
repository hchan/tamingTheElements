---
status: done
added: 2026-11-29
size: S
sim: no
---

# Hit core: flat disc, make it smaller and textured

Item 4 of [qa-r39-hit-feel](../brainstorm/qa-r39-hit-feel.md), the only open item. The white contact core is a flat disc that hides the foe's face for about 8 ticks on bright stages. Try a smaller core, a brighter ring, a textured (noise or gradient) fill and more shards. Check with a real-game screenshot on the lava stage. Client FX only.

Shipped: already on main before this WP. The contact core is smaller (`CORE_RADIUS` 20-44 in `src/game/fx/hit-feel.ts`, commit 93e0267f6), element-tinted rather than white, and element-shaped with textured pieces (droplet crown, dust and shards, slashes, ring; `core()` in `src/game/fx/hit-streak-view.ts`, commits 8e1dcc962, 7c4f5e806). No code change.
