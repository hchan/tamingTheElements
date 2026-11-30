---
status: done
progress: 2026-11-30 fixed test fixture group values
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# Fix action-bar-slot-art typecheck

TS2352 in src/game/hud/action-bar-slot-art.test.ts: fixture used group "attack"; BarGroup is hero|common|team. Now uses hero and common.
