---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# P2 health bar fills from the centre outward

Left over from street-fighter-hud: bars.ts lines ~133-137 fill from minX on both sides, so the P2 bar drains the wrong way. Mirror the P2 fill so both bars drain toward the outer edge. View-only. Files: src/game/hud/bars.ts and its test. Accept: unit test of fill rect for team 0 and 1.

Progress 2026-11-28: confirmed (slimBar team 1 filled from minX, the centre side). Fixed via BarGeometry.mirror + barFill.startX/fillSegments (bars.ts), painter trail/ticks/rest, slimBar(1).mirror, tag-fx redSpan/mainBarOf. Unit tests in bars-pure.test.ts and tag-fx.test.ts. Follow-up: real-game screenshot; Classic mainBar/bench chips left unmirrored.
Screenshot 2026-11-29: .scratch/sf-mirror/mirror.png (P1 60%, P2 30%): P2 fill sits at the outer right edge, trail toward the centre. Done.
