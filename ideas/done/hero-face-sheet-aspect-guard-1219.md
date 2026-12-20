---
status: done
priority: medium
added: 2026-12-19
---

# Hero face sheet aspect guard

Source: [hero-silhouette-proportions](../brainstorm/hero-silhouette-proportions.md) ("check ... hero-select framing for non-square sprites"). Pin that `.heroFace` (400% 100%) only meets small sheets of 4 square frames, and that `.tsFace.tsPainted` keeps `contain`.

## Outcome

Added `tests/repo/hero-face-sheet-aspect.test.ts`: reads IHDR width/height of every CHARACTERS small map sheet (width = 4 x height), and asserts the tsPainted rule starts with `background-size: contain`. Not vacuous: a doctored fiara.png header (400x80) and `contain, cover` changed to `cover, cover` each failed it, then were reverted. No source, art or manifest change.
