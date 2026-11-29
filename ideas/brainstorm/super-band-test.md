---
status: brainstorm
added: 2026-11-29
---

# Unit test for src/game/fx/super-band.ts and super-slot.ts

sim: no | size: small | blocked-by: none

super-band.ts (bandExt, sweptSpan, band constants) and super-slot.ts (superBandSlot) are only touched by the chip-icons test. Add src/game/fx/super-band.test.ts pinning the pure geometry: slot choice with and without avoid rects, both caster sides, swept span clamping. Cover each exported function's normal and edge cases, and mutate one branch to prove a test fails. No source change unless a bug is found (then record it in the report). Do not touch tools/ci/*.json or any file under src/core.
