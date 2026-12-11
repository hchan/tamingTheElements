---
status: done
added: 2026-12-08
sim: no
size: S
---

# Reuse clamp01 in tag-fx and hit-feel

`clamp01` is exported from src/game/views/pose-math.ts. Replace the inline `Math.min(1, Math.max(0, x))` copies in src/game/hud/tag-fx.ts and src/game/fx/hit-feel.ts with it. Behaviour identical (NaN passes through). Acceptance: no inline clamp patterns remain in either file; existing tests pass.
