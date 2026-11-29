---
status: done
added: 2026-11-28
---

# Earth mirror: foe hard to pick out (from qa-r81 finding 3)

Rokcore vs Pax are both grey rock golems on a flat sand earth stage; when they overlap the foe is hard to see.
No AI-side tint or outline exists in `src/game/fx/hero-grade.ts` (only a Rokcore sunlit rim).
Try a subtle foe-side outline or tint on same-silhouette matchups. Needs a real-game screenshot to verify. Non-sim, low priority.

## Built (2026-11-28)

Foe-side aura (crimson, x1.6 alpha) and ground shadow (crimson, wider, 0.95 alpha) in `character-view.ts` (team !== 0). Screenshot: `.scratch/earth-mirror/after2.png` (before: after.png is a weaker first try). No sprite tint, so hero art is untouched.

Shipped: 151e7c3e9 Merge Merge earth-mirror-foe-readability (earth-mirror-foe-readability)
