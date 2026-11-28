---
status: done
added: 2026-11-27
---

What shipped: pill seconds at 17 px (pillFontPx), verified in a real 2v2 shot; spec tag-bench-cooldown-shot.spec.ts.

# Tag bench cooldown is hard to read at 1280x720

Split from qa-r117-findings (item 10, low). The bench slot's tag cooldown ("3.0s" / "2.6s") is tiny at 1280x720, while the TAG! call and portrait swap read well. Idea: larger cooldown figure or a clearer READY / seconds label on the bench portrait, in `src/game/hud/slim-hud.ts` and `src/game/hud/tag-fx.ts` (the cooldown word is already built there).

Not re-verified on main 2026-11-27: the r118 and r119 scorecards note the tag pill as clear, so first take a real-game 2v2 screenshot at 1280x720 to see whether it still reads badly. Visual change: needs a real-game screenshot and an a11y-ux-reviewer pass before it is called done.

Status 2026-11-28 (b86): pill seconds now 17 px (was 12) via `pillFontPx` in slim-hud.ts, applied in tag-view.ts; unit-tested. Screenshot owed: before shot shows only the ready "TAG" pill; a cooldown (after-tag) real-game shot is still needed (arena.tag() did not trigger in the HUD shots spec).

Verdict 2026-11-28 (b116): real-game 2v2 1280x720 shot after a tag (3 key, then 40 ticks) viewed: the bench pill reads "2.2s" at 17 px, clear and legible beside the portrait, as does the in-row "Tag 3s" slot and the TAG! call. Spec `tests/e2e/tag-bench-cooldown-shot.spec.ts` (the route is the Digit3 key with a live step, not `arena.tag()` alone) asserts the probe line `TAG \d.\ds` and attaches the PNG. No further change needed.
