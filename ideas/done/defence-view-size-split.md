---
status: done
added: 2026-11-29
size: S
sim: no
---

# Split defence-view.ts under the size cap

`src/game/fx/defence-view.ts` was 501 lines (cap 500, `tests/repo/file-size.test.ts`). Pure move: the Snag rope loop painter goes to `defence-rope.ts` (`drawRope`); exports and the `defenceState` probe are unchanged.
