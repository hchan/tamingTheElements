---
status: done
added: 2026-11-27
---

# Super name text pale-on-pale while the band fades (Air stage)

QA r73 (sup-d-cyclonius-near-3.png): on the Air stage the super name fades with the band and goes pale on a pale sky, so it is readable but low contrast mid-fade. Not checked in code yet (`src/game/fx/super-view.ts` sets the name alpha with the band; `titleAlpha` in `super-cinematic.ts`).

Next: take a real-game screenshot of the Air super fade at 3-4 points, measure contrast, and if it is below the bar, keep the name at full alpha to the end of the fade or add a dark outline. Low priority; no sim change.

Done: title alpha is already a hard cut (no fade); the real cause was a pale tint on a pale sky, so `nameStrokePx` in super-view.ts widens the dark outline (9 px) for pale tints.
