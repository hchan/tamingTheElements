---
status: idea
added: 2026-11-27
---

# Water stage has no terrain features

Split from qa-r117-findings (item 9). The water arena has 0 terrain patches and no props, so it reads as a plain void next to fire (5 patches and chips), earth (boulders) and air (patches). Idea: ice floes, puddles or frozen props that read as an arena with features, in the element theme (see feedback-arena-terrain-only: 2D side-on natural terrain, no buildings or pillars).

Needs: art-director approval for any new art; a terrain-fx test for the water props; a real-game screenshot of the water stage (1280x720) before it is called done. Check `src/game/fx/terrain-ambient.ts` and `terrain-fx.ts` first; the water patches are sim-side, so keep any sim change out of this item (visual only).
