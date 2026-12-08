---
status: done
added: 2026-11-12
---

# Command-input special moves

Source of the idea: Street Fighter II / Marvel vs Capcom. Quarter-circle and dragon-punch style motions (down, down-forward, forward + attack) on top of the 8-way aim, with a forgiving input buffer. One special per hero to start; pad and touch need a macro alternative.

## Progress (2026-11-29)

Already in the sim/input: 8-way aim (`src/core/math/dir8.ts`, `dir8FromSigns`), auto-face, held 8-way override (WP 37), key/pad maps in `src/game/input/`. Nothing records direction history, no input buffer, no motion recognition.

Missing and ranked slices:
1. (done, view-side) Pure input-history formatter: `src/game/hud/input-history.ts` (numpad/arrow readout, facing-mirrored).
2. View-side: wire the formatter into a Training readout fed from the local keyboard agent (no src/core).
3. Pure motion matcher over `HistoryEntry[]` (2-3-6, 6-2-3, forgiving window) in `src/game/` (no src/core).
4. src/core: per-entity direction ring buffer and a motion-trigger input bit in the tick input; touches netcode/replay/goldens.
5. src/core: one special per hero bound to a motion; balance and goldens.
6. Pad/touch macro alternative (one button = the motion).
