---
status: done
priority: high
added: 2026-12-15
---
# Facing proof: World Tour picker icons, HUD portraits, arena

Owner reported nykra, zephra, umbrel face the wrong way in picker icons and gameplay. Fix 35e1b47c2 mirrored strips; nobody viewed real-game shots.
Spec tests/e2e/roster-icons-facing-shots.spec.ts saves the picker grid, icons, and two fights (nykra v umbrel, zephra v nykra) HUD and arena. Findings are in the builder report; no art changes here.
