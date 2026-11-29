---
status: done
added: 2026-11-28
---

# Hard-CC body animations: iced, downed, silenced, dazed (renderer only)

Slice of [crowd-control-animations](../in-progress/crowd-control-animations.md), from [docs/CC-ANIMATION-AUDIT.md](../../docs/CC-ANIMATION-AUDIT.md) gaps 1-4. No `src/core`.

- Read statuses 10-13 via `forEachStatus` in `src/game/fx/cc-view.ts:192` (today only ids 5, 6, 9) and add CC kinds to `cc-fx-look.ts` (`CcKind`, `CC_LOOKS`, priority, release): iced = frost crust, frozen pose, crack release; downed = fall, lie, rise; silenced = muffled mark over the head or mouth (not held); dazed = head sway with orbiting motes on the body (ring stays).
- Start / hold / release beat for each, glyph codes it without colour, reduced motion keeps the static pose.
- Tests in `cc-fx.test.ts` and `cc-view.test.ts` (kinds resolve, release fires once); real-game screenshots per the visual-work rule.
- Shared files: `cc-fx-look.ts`, `cc-fx.ts`, `cc-view.ts` (one agent).

## Shipped (2026-11-28)

Renderer only: `CcKind` iced, downed, silenced, dazed read from statuses 11, 12, 13, 10 in `cc-view.ts`; kinds, priority, glyphs, releases (crack, rise, dissolve, shake) in `cc-fx-look.ts` / `cc-fx.ts`; overlays in `cc-fx-parts.ts` (frost crust, ground scuff plus dust, struck-through ring, orbiting motes; static under reduced motion); pose maths in `views/cc-pose.ts`. Tests in `cc-fx.test.ts`, `cc-view.test.ts`, `tests/e2e/cc-fx.spec.ts` (long gate). Body pose and tint are not yet applied to the hero sprite: see [cc-pose-wiring](../in-progress/cc-pose-wiring.md).
