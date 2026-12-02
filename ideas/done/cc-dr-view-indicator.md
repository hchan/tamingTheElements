---
status: done
added: 2026-11-29
---

Status: the Arcade CC diminishing-returns level (CcBucket: disorient, incapacitate, stun, silence) has no visible indicator, and the render view cannot supply one without a src/core change.

# Visible DR indicator for CC buckets (sim gap)

Found while verifying wow-diminishing-returns (2026-11-29):

- The DR level lives in the hidden `StatusId.ccWard` status (2 bits per bucket in `mag`, read by `ccLevel` in `src/core/sim/systems/arcade/cc-state.ts`). `view.forEachStatus` skips it on purpose (`src/core/sim/view.ts`), and `RenderView.arcade()` has no DR field. Only the AI observation (`foeCcImmune`) reads it.
- `src/game` has no consumer: grep for CcBucket, ccLevel or diminish in `src/game` and `src/ui` finds nothing. The HUD chip list (`src/game/hud/status-icons.ts`) shows SNAGGED and NO SNAG but nothing for daze, ice, down or silence DR.
- Slice (needs src/core, so a sim-owner builder): add per-bucket DR level (0 full, 1 half, 2 immune) and ticks left to the Arcade render view (a read-only field, no sim state or hash change), then a DR or IMMUNE chip in `status-icons.ts` that uses a glyph or word, not colour alone. A unit test in `status-icons.test.ts` and one in the view tests.
- Alternative with no core change: a src/game tracker fed by `ccStarted.level` and `ccResisted` (reason immune) events (the ward expires `length + CC_DR_RESET_TICKS` after start). It misses events skipped on rewind or spectator join, so the view field is preferred.

Coverage notes (from reading tests):

- Covered by a DR test: daze (cc-daze.test.ts: 70, 35, immune, reset), ice (cc-iced.test.ts: 45, 22, immune, reset), knockdown (cc-downed.test.ts: 40, 20, immune, reset), silence (cc.test.ts).
- Not bucket DR: Snag root has its own flat immunity (`SNAG_IMMUNE_TICKS` = 75 after release, no halving step; covered in snag.test.ts and shown as the NO SNAG chip). Decide whether Snag should join a bucket (halving) or keep the flat window.
- Classic-mode freeze (status 5) and Arcade iced are different paths; only iced has DR. No test pins that classic freeze has none.

Progress (2026-11-30, cc-dr-view-indicator): the no-core tracker is built (`src/game/hud/cc-dr-tracker.ts`, unit test, `tests/repo/cc-dr-tracker-drift.test.ts` pinning the copied constants). Remaining: feed it the ccStarted/ccResisted events in the scene and draw a DR or IMMUNE chip in `status-icons.ts` (word plus glyph, not colour alone); the view-field route in src/core is still preferred long term.

Progress (2026-11-30, presentation slice): done. `ccDrRaws` and the optional trailing `dr` parameter of `collectStatusChips` draw HALF and IMMUNE chips (word plus `plus` glyph) in `status-icons.ts`, with tests. The wiring slice is filed as `cc-dr-hud-feed-wiring`. Remaining: that wiring and a real-game screenshot.

## Findings

- 2026-11-30: merged by 9d8cb943b.

Progress (2026-12-01, cc-dr-export-reset-ticks): `CC_DR_RESET_TICKS` is exported from the core barrel; `platform/cc-dr-window.ts` now re-exports it (no duplicated constant) and the drift test pins barrel equals core. The tracker itself was already built.
