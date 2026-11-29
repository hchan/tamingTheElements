---
status: done
added: 2026-11-28
---

# Over-time and hidden status overlays: burning, venom, mending, wound, thorns, kindled (renderer only)

Slice of [crowd-control-animations](../brainstorm/crowd-control-animations.md), from [docs/CC-ANIMATION-AUDIT.md](../../docs/CC-ANIMATION-AUDIT.md) gaps 5-7. No `src/core`. Coordinates with [hot-dot-abilities](../brainstorm/hot-dot-abilities.md) and [idle-element-auras](../brainstorm/idle-element-auras.md).

- Add `STATUS_LOOKS` entries (`src/game/fx/status-fx.ts:28`, ids 16-20) so `status-fx-view.ts:90` draws a loop plus apply/expire beat: burning flame licks, venom dripping green motes, mending rising motes, wound a bleed mark, thorns spikes.
- Caster-side cue for the hidden Ember prime (kindled 15) until it is spent; a stronger loop for superArmour (8).
- Muted colours and a non-colour icon shape each; reduced motion = static icon pose; tests in `status-fx.test.ts`.
- Shared file: `status-fx.ts` (one agent); independent of the hard-CC slice.

## Progress (2026-11-28)

Done: STATUS_LOOKS 16-20 (thorns, wound, burning, venom, mending) with loops in `src/game/fx/status-dot-view.ts`, stronger guard (8) shell, reduced-motion static poses, tests in `status-fx.test.ts`, spec `tests/e2e/status-dot-hot.spec.ts` (P2). Remaining: kindled (15) caster cue is coded but unreachable because `src/core/sim/view.ts:415` hides it; see [kindled-prime-view-exposure](../brainstorm/kindled-prime-view-exposure.md).

## Done (2026-11-29, stale sweep)

Shipped in `d2c0e0c93` (Draw burning, venom, mending, wound, thorns and stronger guard overlays). The one remaining item (kindled caster cue reachable) is tracked as [kindled-prime-view-exposure](../brainstorm/kindled-prime-view-exposure.md).
