---
status: done
added: 2026-11-27
---

# Repeated WATER +HP pickup labels compete with fighters (from qa-r57)

Source: `ideas/done/qa-r57-findings.md` (open item 3, first seen in r55). Terrain patch labels (`PATCH_WORDS` in `src/game/fx/terrain-fx.ts`, `WATER +HP` among them) repeat at the same size as the fighters' names and life bars, so during a rain fight they draw attention away from the characters.

Work: make the repeated pickup labels smaller or fainter (or show the word once per patch, not per tile), keeping the glyph readable on the stage floor. Visual change: verify with a real-game screenshot (play-local skill) on a rain stage and a 1v1 at 1280x720 before calling it done.

Acceptance: a test pins the chosen label scale or the once-per-patch rule; screenshot shows fighters read first; no `src/core` change.

What shipped: already in main before this pass: one chip per layout (chipOwner, qa-r112), shown only for the first-seen hint (labelHintAlpha, about 4 s) and faded to 0.15 while a fighter is near (terrain-view.ts); chipOwner is pinned in terrain-fx.test.ts. No code change needed.
