---
status: done
added: 2026-11-29
sim: no
size: S
---

# Gem outline shapes per element (G4 prep, no wiring)

Pure part of element-gems-g4 that does not need G1: src/game/fx/gem-shapes.ts gives each element a distinct gem outline (shape, not colour alone, per docs/design/element-gems.md 'Readability (view, G4)') and a duck-typed draw onto a Graphics-like object, plus a steady glow under reduced motion. Procedural Graphics only. Not mounted until G1 lands (same pattern as replay-ghost.ts).
Files: gem-shapes.ts, gem-shapes.test.ts. Test: 4 outlines differ in vertex structure, closed, deterministic; reduced motion gives a constant glow.
