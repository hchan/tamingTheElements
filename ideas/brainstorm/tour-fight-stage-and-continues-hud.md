---
status: idea
added: 2026-11-27
---
# Tour fight HUD: stage number and continues count (from qa-r65)

The Tour fight HUD shows no stage number or continues count. The stage string exists only on the stage card and splash (`src/game/hud/round-cards.ts`, `src/game/scenes/arena-setup.ts`), not in `src/game/hud/` or `Hud.ts`.

Small: a one-line chip from the Tour run, placed in the HUD without touching the shared HUD files (`Hud.ts`, `arcade-hud.ts`, `action-bar.ts`) unless the owner approves. Needs a real-game screenshot before it is called done.
