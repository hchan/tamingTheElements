---
status: done
priority: low
added: 2026-12-08
---
# Training frame data: Run row

Goal: `LastCastTracker` (src/game/app/training-frame-data.ts) reports Run Away / Run Towards casts from `actionBar.run`
(start seen as `activeUntil` rising; active = the run length, recovery = the cooldown rest), after the elemental and trap
rows. Test: "Run casts" in src/game/app/training-frame-data.test.ts. Also corrected the accuracy idea: Cleanse is a water
elemental already covered by the elemental row, so only Run was missing.
