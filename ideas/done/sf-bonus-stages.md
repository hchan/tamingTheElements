---
status: done
added: 2026-11-12
---

# Bonus stages

Source of the idea: Street Fighter II / Marvel vs Capcom. After every third World Tour win, a short bonus stage: smash a barrel or crystal (Ice, Earth, Fire, Air themed) with a hero's ability for score or an unlock. Doubles as a sim-free minigame.

## Slice 1 done

Pure model in `src/game/app/bonus-stage-model.ts` (trigger every third win, targets per element, 20 s tick timer, score, reward tier). Wiring is `ideas/done/sf-bonus-stages-wiring.md`.

## Status 2026-11-29

Slices 1 (model) and 2 (view, tour wiring, rewards store) are in; the store now has its own test. Remaining: per-element barrel and crystal art (art session) and a reward screen listing saved Gold/Silver/Bronze totals. No sim changes needed.
