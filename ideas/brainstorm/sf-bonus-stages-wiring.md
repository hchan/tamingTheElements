---
status: in-progress
added: 2026-11-29
---

# Bonus stages slice 2: scene wiring

Wire `src/game/app/bonus-stage-model.ts` into World Tour: call `bonusStageDue(tourWins)` from the tour progress count after a win, then run a bonus scene (themed barrel/crystal targets from `bonusElementFor`, hero ability smashes them, `bonusStageTick` per sim-free tick, `bonusStageSmash` on hit), show the tier from `bonusTier`, and grant the reward. Needs art for barrels and crystals per element and a persistence field for the reward. Player words: Bonus Stage, Gold, Silver, Bronze only.
