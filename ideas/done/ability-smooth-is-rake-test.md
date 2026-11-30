---
status: done
added: 2026-11-30
---

# Unit test for isRakeDef in ability-smooth

`isRakeDef` (src/game/fx/ability-smooth.ts) has no direct test. Add one in src/game/fx/ability-smooth.test.ts: true for the index of the `talonRake` def in ALL_ABILITIES, false for -1, 1.5, NaN, out-of-range and a non-rake def.
