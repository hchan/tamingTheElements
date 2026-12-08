---
status: idea
added: 2026-11-29
priority: medium
---

# export-dash-cancel-window-to-view

`src/game/hud/cancel-window.ts` duplicates `DASH_CANCEL_TICKS` (10) as `LINK_WINDOW_TICKS` because `src/core/index.ts` does not export it. Export it (append-only) and import it in the view, or expose `confirmTick` in `RenderArcade`. Touches src/core, so wait until the night is pushed. Part of [sf-combo-links-cancels](../done/sf-combo-links-cancels.md).

## Progress (2026-11-30)

Drift guard added: tests/repo/dash-cancel-window-drift.test.ts fails if LINK_WINDOW_TICKS and DASH_CANCEL_TICKS diverge. The export itself (src/core/index.ts) is still open, so status stays idea.
