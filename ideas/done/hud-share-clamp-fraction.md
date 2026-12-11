---
status: done
sim: no
size: S
added: 2026-12-08
---

# HUD: share one clampFraction

"NaN counts as full (1), else clamp to 0..1" is written three times (bars.ts grimHealthColor, bars.ts local clamp01, slim-hud.ts). Export one `clampFraction` from src/game/hud/bars.ts, use it in all three, delete clamp01, and test it in bars-pure.test.ts. The NaN-only unclamped checks in bars.ts stay as they are.
