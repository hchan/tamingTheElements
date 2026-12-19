---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# Training frame data: Dash and Guard, slots beyond team 0

Slice B of [sf-training-mode](../in-progress/sf-training-mode.md). Show frame data for Dash and Guard, and for slots beyond team 0.

Files: `src/game/app/training-frame-data.ts`, `src/game/app/training-panel-view.ts`, `src/game/app/training-frame-data.test.ts`.
Acceptance: unit test fails without the change; gate:commit green.

Progress: done 2026-11-29 (branch training-fd). Frame data now covers Dash (invulnerable window as active) and Guard (parry window), the Capture slot, and the foe (team 1, shown as a second "Foe" line). Phases are estimates mirrored from src/core/data/arcade.ts and pinned by a test.
