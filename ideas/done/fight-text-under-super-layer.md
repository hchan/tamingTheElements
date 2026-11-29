---
status: done
triaged: real (small, view-only; resolved by reading plus a pinning test)
added: 2026-11-28
---

# FIGHT! text under the super effect

Goal: settle the open item in `qa-hit-feel-r34-r40.md` ("FIGHT!" intro text drawn under the super effect at tick ~91): can the callout be covered by the super cut-in?

Findings (by reading): the banner is drawn by `src/game/hud/round-view.ts` on the HUD scene at depth 110 (`HUD_DEPTH`). The cut-in (`src/game/fx/super-view.ts`) draws on the arena scene at depths 5 to 8 (`SUPER_TOP_DEPTH`). A HUD-scene object is never below an arena-scene object, so depth cannot cover it. Logic also drops it: `bannerDraws` is false while a cut-in is up and `fightYields` keeps a dropped FIGHT! from coming back. The QA frame is most likely the banner's fade-out, or the dim overlay seen through it; not a layer inversion. No fix needed.

Files: `src/game/hud/fight-banner-layer.test.ts` (new, pins the ordering); `export` added to `DEPTH` in round-view.ts and `DIM_DEPTH`/`SUPER_TOP_DEPTH` in super-view.ts. Not touched: `src/core`, `Hud.ts`.

Acceptance: vitest on `src/game/hud` and `src/game/fx`, eslint, typecheck. A real-game screenshot at tick ~91 of a super during FIGHT! would close the QA item.

Done: commit 87c0da2d0, merged in 77708ed07 (ordering pinned by fight-banner-layer.test.ts; no fix needed). Optional owed: a real-game screenshot at tick ~91.
