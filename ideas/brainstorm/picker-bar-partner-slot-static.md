---
status: idea
added: 2026-11-30
sim: no
size: S
---

# picker-bar partner slot 33 px under the bar at 1280x720 (static fix, UNVERIFIED)

Cause (static): 8ff04072c turned the Versus options into a two-row grid with `.vsSegment` min-height 36 px; the `(max-height: 820px)` laptop block (34 px) lost on specificity, so two rows cost ~16-20 px more than planned and the 2v2 partner slot ended 33 px below the bar (see picker-bar-versus-partner-slot-red-1130.md).
Fix: in the laptop media block of src/ui/styles/picker-compact.css, grid segments 26 px high, no row gap. Saves about 22 px of the 33; may need more (e.g. hint or heading) once measured.
UNVERIFIED: PC down (exit 94). Owed: `pnpm e2e -- tests/e2e/picker-bar.spec.ts` on the PC, plus a real-game screenshot at 1280x720 (Versus, 2v2).
