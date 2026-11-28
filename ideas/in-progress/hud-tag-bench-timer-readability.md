---
status: idea
added: 2026-11-27
---

# Tag bench cooldown is hard to read at 1280x720

Split from qa-r117-findings (item 10, low). The bench slot's tag cooldown ("3.0s" / "2.6s") is tiny at 1280x720, while the TAG! call and portrait swap read well. Idea: larger cooldown figure or a clearer READY / seconds label on the bench portrait, in `src/game/hud/slim-hud.ts` and `src/game/hud/tag-fx.ts` (the cooldown word is already built there).

Not re-verified on main 2026-11-27: the r118 and r119 scorecards note the tag pill as clear, so first take a real-game 2v2 screenshot at 1280x720 to see whether it still reads badly. Visual change: needs a real-game screenshot and an a11y-ux-reviewer pass before it is called done.

Status 2026-11-28 (b86): pill seconds now 17 px (was 12) via `pillFontPx` in slim-hud.ts, applied in tag-view.ts; unit-tested. Screenshot owed: before shot shows only the ready "TAG" pill; a cooldown (after-tag) real-game shot is still needed (arena.tag() did not trigger in the HUD shots spec).
