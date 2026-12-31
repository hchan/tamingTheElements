---
status: done
added: 2026-12-31
priority: low
size: small
sim: no
class: bug
---

# graphics-lost-before-ready-1231

A graphics context lost between the renderer being made and the game being ready showed no "The graphics stopped."
notice: the screen stayed black with no words, and a local fight ran on unseen.

## Outcome

`boot/game-guard.ts` asks the renderer at `ready` whether the context is already lost. Test:
`src/game/boot/game-guard-early-loss.dom.test.ts` (failed first). Found by a hunt, not owner-reported; the window is very
short and was only reproduced with a fake game. No browser run.

## Files

- `src/game/boot/game-guard.ts`
- `src/game/boot/game-guard-early-loss.dom.test.ts`
- `ideas/done/graphics-lost-before-ready-1231.md`
- `docs/qa-regressions/2026-12-31-graphics-lost-before-ready-no-notice.md`
- `docs/QA-REGRESSIONS.md`
