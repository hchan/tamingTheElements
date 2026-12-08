---
status: done
merge: f4b893a73
added: 2026-11-29
---
# Bench +15% label at 12 px in hud-portraits

The bench chip size half landed (CHIP_SIZE 60, CHIP_PITCH 64). The label half did not: `hud-portraits.ts` still draws the marker label at 10 px on the glyph row, so `+15%` crowds the glyph. `bench-support-markers.ts` already exports `BENCH_LABEL_PX` (12), `BENCH_LABEL_ROW` (14), `markerLabelSlot()` and `labelWidth()`, used only by a test.

Goal: `drawMarkers` in `src/game/hud/hud-portraits.ts` uses `markerLabelSlot` and the 12 px size, glyph and number on separate rows if needed.
Files: `src/game/hud/hud-portraits.ts` (held by support-bench-hud until it merges; claim after), `bench-support-markers.ts`, a bench-chip spec.
Acceptance: a real-game screenshot at 1280x720 shows the label clear of the glyph; the bench-chip-markers spec passes on the PC.
