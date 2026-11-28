---
status: in-progress
added: 2026-11-27
---

# Long-fight damage numbers pile up (QA r89 P3, desktop)

Leftover from [qa-r89-findings](../done/qa-r89-findings.md), P3. In a long fight (about 1500 ticks) the arena shows a pile of small damage numbers and 100+px combo digits over both fighters; at 390 px the hero is hidden for several frames. Hits landing on the same tick are fanned out (`NUMBER_FAN` in `src/game/hud/arcade-hud.ts`) but nothing merges hits within a few ticks, so the pool still fills with one number per hit.

Fix idea: cap the number count per fighter, merge hits that land within a few ticks into one number, and keep the big combo digits above the head. Acceptance: a real-game screenshot of a long fight at 1280x720 (desktop only; phone is parked) shows the hero readable, and a unit test on the pool model fails without the merge.

Evidence from r89 (`.scratch/r89/`, gitignored): `p390-curomo-3long.png`, `p390-curomo-8supercut.png`. Not re-checked on current main with a screenshot.

## Progress (2026-11-28, idea-b82)

Shipped in `ArcadeHudModel.spawn`: hits within NUMBER_MERGE_MS (140) and NUMBER_MERGE_PX (70) of a live number add into it, and at most NUMBERS_PER_FIGHTER (4) numbers stay live per fighter (oldest reused). Unit tests in `src/game/hud/arcade-hud.test.ts`. Still open: a real-game 1280x720 screenshot of a long fight with hits landing (an idle 1500-tick step shows no damage, so it proves nothing); needs a scripted fight.
