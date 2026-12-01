---
status: idea
added: 2026-11-30
---

Status: the DR chip (`ccDrRaws`, `collectStatusChips(..., dr)`) and `CcDrTracker` exist but nothing feeds the tracker.

# Wire CcDrTracker into the HUD from Arena events

Slice of cc-dr-view-indicator. In the Arena/Hud scene, feed `ccStarted` and `ccResisted` sim events to a `CcDrTracker`, `reset()` it on a new round, rewind or spectator join, and pass `[0..CC_BUCKETS-1].map((b) => tracker.state(id, b, tick))` as the trailing `dr` argument of `collectStatusChips`. Shared file: Hud.ts (one agent at a time). Needs a real-game headless screenshot (Playwright) showing HALF and IMMUNE chips. No sim change.
