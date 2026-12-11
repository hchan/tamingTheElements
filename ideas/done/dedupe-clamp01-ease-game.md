---
status: done
sim: no
size: S
added: 2026-12-08
---

# Dedupe clamp01 and easeOut in src/game

stun-bar-model.ts and cleanse-fx.ts each defined a local `clamp01` identical to the exported one in views/pose-math.ts (same NaN behaviour);
cleanse-fx.ts also repeated `1-(1-t)^2`, which is `easeOut` in fx/signature-view.ts. Both now import them (`ease = easeOut(clamp01(t))`).
hud/bars.ts and fx/ability-smooth.ts keep their own clamp (different NaN handling). No behaviour change.
