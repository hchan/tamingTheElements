---
status: idea
added: 2026-11-28
---

# Hard-CC body animations: iced, downed, silenced, dazed (renderer only)

Slice of [crowd-control-animations](../in-progress/crowd-control-animations.md), from [docs/CC-ANIMATION-AUDIT.md](../../docs/CC-ANIMATION-AUDIT.md) gaps 1-4. No `src/core`.

- Read statuses 10-13 via `forEachStatus` in `src/game/fx/cc-view.ts:192` (today only ids 5, 6, 9) and add CC kinds to `cc-fx-look.ts` (`CcKind`, `CC_LOOKS`, priority, release): iced = frost crust, frozen pose, crack release; downed = fall, lie, rise; silenced = muffled mark over the head or mouth (not held); dazed = head sway with orbiting motes on the body (ring stays).
- Start / hold / release beat for each, glyph codes it without colour, reduced motion keeps the static pose.
- Tests in `cc-fx.test.ts` and `cc-view.test.ts` (kinds resolve, release fires once); real-game screenshots per the visual-work rule.
- Shared files: `cc-fx-look.ts`, `cc-fx.ts`, `cc-view.ts` (one agent).
