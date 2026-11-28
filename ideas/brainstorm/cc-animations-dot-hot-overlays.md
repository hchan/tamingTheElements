---
status: idea
added: 2026-11-28
---

# Over-time and hidden status overlays: burning, venom, mending, wound, thorns, kindled (renderer only)

Slice of [crowd-control-animations](../in-progress/crowd-control-animations.md), from [docs/CC-ANIMATION-AUDIT.md](../../docs/CC-ANIMATION-AUDIT.md) gaps 5-7. No `src/core`. Coordinates with [hot-dot-abilities](hot-dot-abilities.md) and [idle-element-auras](idle-element-auras.md).

- Add `STATUS_LOOKS` entries (`src/game/fx/status-fx.ts:28`, ids 16-20) so `status-fx-view.ts:90` draws a loop plus apply/expire beat: burning flame licks, venom dripping green motes, mending rising motes, wound a bleed mark, thorns spikes.
- Caster-side cue for the hidden Ember prime (kindled 15) until it is spent; a stronger loop for superArmour (8).
- Muted colours and a non-colour icon shape each; reduced motion = static icon pose; tests in `status-fx.test.ts`.
- Shared file: `status-fx.ts` (one agent); independent of the hard-CC slice.
