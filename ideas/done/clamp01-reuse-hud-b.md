---
status: done
added: 2026-12-08
sim: no
size: S
---

# clamp01 reuse in HUD (b)

Replace inline `Math.min(1, Math.max(0, X))` clamps in src/game/hud (action-bar, action-bar-cooldown, action-bar-layout, round-cards, buffs, status-icons) and src/game/app/gem-powerups.ts with `clamp01` from views/pose-math; delete the local copy in action-bar.ts. Left alone: bars.ts, slim-hud.ts (NaN variants), the 0.1-floor clamp in action-bar-layout, and the three-argument fade clamp in round-result-view.
