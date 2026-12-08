---
status: done
added: 2026-11-29
size: S
---

# Slow ring on the water floor: a real-game shot spec (refines todo-ring-plates-reshoot)

Finding: todo-ring-plates-reshoot.md names no file, and no `water-slow.png` exists in the tree. Shipped plates are public/assets/img/fx/status/{freeze,slow,speed,tide,daze}.png (128x128, art-director approved 2026-11-24 / 2026-11-27). On water floors slow is not a separate plate: plateStyle() in src/game/fx/status-ring-art.ts draws slow.png amber (0xd8a15a) with a dark outline copy (35dcfaf07). tests/e2e/status-ring.spec.ts never selects the water stage (default stage only), so nothing shoots slow on water.
Next step: add a spec (long gate, visual) that forces the water stage as tests/e2e/arcade-stage-floors.spec.ts does (Curomo weather call, `?ff=arcade`), grants status 6 via `arena.grantStatus`, and saves a tight crop under SHOT_DIR; then art-director reviews that shot. Files: a new tests/e2e spec only; no plate PNG change unless the review rejects the amber look. Size S. Sim-blocked: no.

Done: merged on main as bc8b3ad16 Merge Merge status-ring water-slow test (ring-slow-water-shot-spec).
