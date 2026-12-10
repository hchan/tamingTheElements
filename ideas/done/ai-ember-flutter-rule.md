---
status: done
priority: low
added: 2026-12-10
---

# AI usage rule for the Ember Flutter, dark slice (WP ai-ember-flutter-rule)

Fiara's scripted AI plants the Ember Flutter (slot 3) when the foe's centre is ARCADE_AI_FLUTTER_MIN_PX (TRAP_PLACE_PX - FLUTTER_BLAST_PX = 16) to ARCADE_AI_FLUTTER_MAX_PX (300, about 2 s of chase at 3 px/tick) px away (Chebyshev), the foe is not guarding, and no own Fire Bomb is live; `canPlant` still checks cooldown, team cap and a free spot. Behind `ARCADE_AI_FLUTTER_ON = false` and `EMBER_FLUTTER_ENABLED = false`, so flag-off behaviour and the state hash are unchanged (no SIM bump). Pure function `flutterPlantWanted` in `src/core/agents/scripted-ai/arcade-flutter.ts`, one wired line in `arcade.ts`; tests in `arcade-flutter.test.ts`. Band numbers are estimates. Not done: skipping a plant while a Water shot lines up (douse); no cheap data. Parent: [signature-slot3-fiara](../brainstorm/signature-slot3-fiara.md).
