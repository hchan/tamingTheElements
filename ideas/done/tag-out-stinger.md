---
status: done
merge: 436424c43
size: S
added: 2026-11-30
---
# tag-out-stinger

Goal: a short slide-out/fade ghost of the outgoing hero at tag time (render-only, reduce-motion: static fade only, no slide).
Files: new src/game/hud/tag-out-fx.ts (pure pose fn: alpha/offset per tick), its test, hook in src/game/hud/tag-view.ts (415 lines, stays <500) on SimEventKind.tagIn.
Test: tag-out-fx.test.ts pins pose curve, end tick, reduce-motion branch. Real-game screenshot of a 2v2 tag (play-local skill) required.
Acceptance: screenshot shows outgoing silhouette; no size-budget raise; no src/core.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: planner slices 2026-11-30.
