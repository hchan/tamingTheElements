---
status: done
sim: no
size: S
added: 2026-12-08
---

# src/game imports src/ui via the alias

`src/game/app/training-panel-view.ts` and `src/game/app/arcade-setup.test.ts` used relative `../../ui/...` imports while the rest of src/game uses `@ui/...`. Switch both and add `tests/repo/game-ui-import-alias.test.ts` that fails on any relative `ui/` import under src/game.
