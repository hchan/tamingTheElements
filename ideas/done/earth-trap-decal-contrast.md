---
status: done
sim: no
size: S
added: 2026-12-02
---
# Earth trap decal contrast

## Problem
The armed trap decal on the earth stage is a small tan spike disc on tan sand and reads weakly (see trap-armed-earth.png from the earth telegraph shot).

## Proposed fix
Add a dark contact shadow/outline under the armed trap decal, values in one module (constants), no change to trap art PNGs.

## Test
Unit test on the constants/helper that fails before the change; e2e arcade-floor-contrast-shots.spec.ts screenshot.
