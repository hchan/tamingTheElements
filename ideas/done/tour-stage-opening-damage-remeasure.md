---
status: done
merge: 4365c9d71
size: S
---
# Re-measure Tour stage 1 opening damage

Measure damage the player takes in the first 6 s of Tour stage 1, headless, 8+ seeds, with Easy opening grace and openingRush. If high, soften openingRush in src/game/app/tour-match.ts (game layer only).

Acceptance: new src/game/app/tour-opening-damage.test.ts with a budget (e.g. <= 30); per-seed numbers in the report; no sim, golden or baseline change.
No src/core change. PC-only browser runs; no laptop gates.
