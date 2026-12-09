---
status: done
priority: low
added: 2026-12-09
---

# Combo head past a side wall can end under a different ceiling chip

Found by the seeded sweep in `src/game/hud/combo-anchor.test.ts` (seed 2026, 1500 cases; the failing case was about 947).

Behaviour: when a combo head sits past a side wall of the frame, `placeCombo` (`src/game/hud/combo-anchor.ts`) clamps the box sideways into the frame margins (`clampNumber`, line ~258). The ceiling is computed for the head's x before that clamp, so after the sideways move the box can sit under a different ceiling chip and its top overlaps it.

Repro: run the sweep with overshoot heads (`headX` outside `frame.x + MARGIN + halfW .. frame.x + frame.w - MARGIN - halfW`) and one to three ceiling chips; the "ceiling" expectation (`o.y - h >= comboCeil(...)` at the final `o.x`) fails. The sweep now gives overshoot runs (about a third) no chips, which hides this.

Options:
- Re-run the chip push (ceiling lookup) after the side clamp, at the clamped x, then clamp again (watch for ping-pong; bound it to a couple of passes).
- Document it as accepted: a head past the wall is an edge case, and the box overlapping a chip for a moment is harmless; keep the sweep exception and say so in the test comment.

No code change in this idea; decide, then add chips back to the overshoot runs if fixed.

## Done (2026-12-09)

Chose option 1: `placeCombo` now looks the ceiling up again at the clamped x and clamps again, at most 2 passes. The seeded sweep gives overshoot runs 1-3 chips over the nearer wall (it failed at case 741 before the fix, passes after).
