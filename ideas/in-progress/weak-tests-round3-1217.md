---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---
# Weak tests round 3

Replaced weak `toBeDefined`/`toBeTruthy` guards with value assertions in:
- src/game/app/board-split-flash.test.ts (exact alpha 0.8/0.4/0.5, exact rect geometry and colours)
- src/game/app/board-cursor.test.ts (confirm returns the exact move: pieceId, x, y, targetId)
- src/ui/screens/garrison.dom.test.ts (Retry shows both heroes by name, unpressed, one extra load)

Each was shown to fail against a deliberate source mutation, then reverted.

Skipped: src/game/fx/* (shared files, one agent at a time; ambient-weather-view-state line 58, idle-aura-reexport). Remaining guards (wiki, hero-panel, hero-voice, board-run, board-reach, tour-clears) are already followed by value assertions.
