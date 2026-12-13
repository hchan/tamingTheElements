---
status: done
added: 2026-11-29
---
# Garrison hover/focus with a seeded profile

Spec: `tests/e2e/garrison-hover-shot.spec.ts` (P2, long gate: visual). Seeds `v0-complete` (12 heroes) through the game master route, 1280x720, headless. Shots: idle, hero hover, hero Tab-focus, locked-button hover, locked-button focus. "Locked tile": garrison rows are never locked, so the locked case is the not-ready `aria-disabled` mode button (Enter Battleground / Practice / Enter Portal with no team picked).

Runs: before the fix on Mac fallback (PC exit 95), exit 0; after the fix on PC, exit 0.

## Findings
- Hero focus ring: gold 3px outline, clearly visible. OK.
- Hero hover (before): 1px white shadow, barely visible against the dark tiles. Fixed: `.garrisonRow:hover` now `box-shadow: 0 0 0 3px #fff` and a lighter fill (`#3c3c64`, not applied to selected rows, which keep `#000080`). Re-shot: clearly visible.
- Text: names 1.2em bold, other lines about 19-20px, white or gold on dark navy. Readable, contrast fine, nothing clipped in the tiles.
- Locked buttons focus: gold ring visible. Hover: no change, which is acceptable for a disabled state.
- Minor, not fixed: disabled buttons use grey text on translucent fill over the busy dragon background (contrast about 3:1 estimate, not measured); "Enter Battleground" wraps to two lines and the three buttons touch each other with no gap. Worth a follow-up in a menu-polish pass.
