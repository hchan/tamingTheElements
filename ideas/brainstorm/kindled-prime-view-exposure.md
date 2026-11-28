---
status: idea
added: 2026-11-28
---

# Expose the hidden kindled prime to the render view so the caster-side cue can show

`src/core/sim/view.ts:415` `forEachStatus` skips `StatusId.kindled` (and `ccWard`), so the renderer never sees the Ember prime. The renderer side is already built and waiting (`KINDLED_LOOK` in `src/game/fx/status-fx.ts`, case 15 in `src/game/fx/status-dot-view.ts`, wired in `status-fx-view.ts`): an orbiting spark on a faint ring until the prime is spent.

- Needs a src/core change (sim claim): either let `forEachStatus` yield kindled, or add a `view.arcade().kindled(id)` accessor; not a sim-state change, so goldens should be unaffected. Check HUD chip code (`collectStatusChips`) still hides it (it reads STATUS_WORD, which has no kindled entry).
- Then add 15 back to `STATUSES` in `tests/e2e/status-dot-hot.spec.ts`.
- Slice of [cc-animations-dot-hot-overlays](../in-progress/cc-animations-dot-hot-overlays.md).
