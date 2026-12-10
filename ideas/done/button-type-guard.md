---
status: done
added: 2026-12-08
sim: no
size: S
---

# Button type guard

A button without `type` submits a surrounding form. All but one of the ~53 button creations in src/ui, src/game/app and src/game/hud set a type; `src/ui/screens/objectives.ts` did not. Fix it and add `tests/repo/button-type.test.ts`, which fails when a button creation has no type assignment for the same variable within 6 lines.
