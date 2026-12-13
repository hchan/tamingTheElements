---
status: done
added: 2026-12-13
priority: medium
---

# Picker pad slots differ from the match (pads[side] vs nthPad)

src/ui/screens/pick-input.ts read `pads[side]` and skipped only null, while the match uses firstPad/nthPad (skip null and connected===false). With `[null, padA]` A picked for P2 in the picker but was P1 in the match; a stale disconnected pad still fired.

What shipped: the poll and the startup pass use nthPad(pads, side) from src/game/input/gamepad.ts; header comment updated. Two dom tests added in src/ui/screens/pick-input.dom.test.ts.
