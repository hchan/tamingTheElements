---
status: done
added: 2026-12-08
sim: no
size: S
---

# super-view-parts-split

Move the private layout helpers of src/game/fx/super-view.ts (createParts .. showBand, about lines 115-279) into super-view-parts.ts, following the character-view-parts.ts pattern. Public API stays.

Files: src/game/fx/super-view.ts, src/game/fx/super-view-parts.ts
Test: src/game/fx/super-view.test.ts unchanged, tests/repo/file-size.test.ts
Acceptance: super-view.ts under 260 lines; no export changes; green
