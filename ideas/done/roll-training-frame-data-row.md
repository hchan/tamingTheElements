---
status: done
priority: low
added: 2026-12-08
---

# Roll row in the Training frame data (roll-training-frame-data-row)

Split out of ideas/done/mvc-roll-cross-slice.md. `RenderArcade.roll(id)` (read-out from `isRoll`, like `superJump`) and `rollFrameData()` (no startup, DASH_TICKS active, ROLL_RECOVERY_TICKS recovery). `LastCastTracker` labels the dash "Roll" when it is one; the row is hidden while `ROLL_ENABLED` is false. View only: no SIM_VERSION change, goldens unchanged. Tests in `src/game/app/training-frame-data.test.ts` flip an injectable `RollRules`.
