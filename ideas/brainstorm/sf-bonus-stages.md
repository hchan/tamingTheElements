---
status: idea
added: 2026-11-12
---

# Bonus stages

Source of the idea: Street Fighter II / Marvel vs Capcom. After every third World Tour win, a short bonus stage: smash a barrel or crystal (Ice, Earth, Fire, Air themed) with a hero's ability for score or an unlock. Doubles as a sim-free minigame.

## Slice 1 done

Pure model in `src/game/app/bonus-stage-model.ts` (trigger every third win, targets per element, 20 s tick timer, score, reward tier). Wiring is `ideas/done/sf-bonus-stages-wiring.md`.
