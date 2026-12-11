---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse the shared lerp in fx and hud

`lerp(a, b, t)` (a + (b - a) * t) is exported from src/game/views/character-view-parts.ts and also copied as a local `const lerp` in src/game/fx/spore-specks.ts, src/game/fx/gem-burst.ts and src/game/hud/combo-anchor.ts. Verify the exported body is the identical formula, delete the three local copies and import the shared one (depcruise must allow fx/hud -> views). Behaviour identical. Acceptance: no local lerp copy in those three files; existing tests pass unchanged.
