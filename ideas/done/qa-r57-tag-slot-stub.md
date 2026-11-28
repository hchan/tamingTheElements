---
status: done
added: 2026-11-27
---

# Second TAG slot beside the bench portraits reads as an empty stub (from qa-r57)

Source: `ideas/done/qa-r57-findings.md` (open item 4, first seen in r55). In 2v2 the second TAG slot next to the bench portraits looks like an empty box at round start, so it reads as a missing feature rather than the bench partner's tag button.

Work: give the slot a clear state at rest (partner portrait and name, or a dimmed "TAG" with the cooldown), so an empty look never shows. HUD layout is a shared hot spot (`src/game/hud/action-bar*.ts`, `Hud.ts`, `main.css`): check the file list with the coordinator before touching `Hud.ts` or `main.css`.

Acceptance: real-game 2v2 screenshot at round start and mid-cooldown; a dom or hud test pins the rest state; no `src/core` change.

Shipped: duplicate of tag-second-slot-empty-stub, fixed in 542cd508f (idea-b63, pillFrame in src/game/hud/tag-fx.ts)
