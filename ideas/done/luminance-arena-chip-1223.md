---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Luminance arena chip view-model

A pure HUD view-model (`src/game/hud/luminance-chip.ts`) mapping a tick to `{ visible, label, favours }` via `luminancePhaseAt` and `LUMINANCE_FAVOURS`; hidden while `LUMINANCE_SIM_ON` is false (flag is a parameter). Not wired into a scene. Test: `src/game/hud/luminance-chip.test.ts`.

## Outcome

Done: `luminanceChipAt(tick, enabled = LUMINANCE_SIM_ON)` in `src/game/hud/luminance-chip.ts`, covered by `src/game/hud/luminance-chip.test.ts`. Core exports added to `src/core/index.ts` (depcruise requires index access). Wiring is filed as luminance-arena-chip-wiring-1223.
