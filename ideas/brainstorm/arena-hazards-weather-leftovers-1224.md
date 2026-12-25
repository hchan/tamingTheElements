---
status: idea
class: bug
added: 2026-12-24
priority: low
sim: no
---

# Arena hazards and weather: smaller findings

Found by the 1224 truth check (`ideas/done/arena-hazards-weather-truth-check-1224.md`). Evidence is a headless match probe
unless it says "from the code".

## View (`src/game/fx/*`, shared, not edited there)

1. The rockfall warning ring is much flatter than the hit box. The box is 112 px square, so an 80 px fighter is hit up to
   95 px above or below its centre (probe: hit at offsets -95 and +95, missed at -100), while the floor ellipse in
   `hazard-view.ts` `drawWarning` is about 61 px tall. Exact change, earth branch: `cy = y + h / 2 + 40`,
   `rw = (w + 80) * (0.85 + 0.15 * pr)`, `rh = h + 80` (the floor region a fighter's feet can be in when hit). Needs a
   real-game screenshot and the art director.
2. The lava column and the fallen rock stay drawn for the 20 active ticks (0.4 s) after the one strike tick, so they look
   dangerous while harmless (`hazard.ts` `strike` runs once). Exact change in `hazard-view.ts` `draw`: for kinds 1 and 3
   use `alpha = endLeft / 20` so the look fades from the strike.
3. The rockfall dust is written for `DUST_TICKS` 25 but the hazard is gone after 20, so its tail is cut (from the code).

## Words

4. `FIRE x2` / "double damage" is exact against a neutral foe only: chart, weather and patch together stop at 2.5x the
   plain hit (`TERRAIN_CAP_PM`, from the code), so with an element advantage the patch adds less than double.
5. `TIDE` names two things: the water hazard chip (pushes) and the status word in the Guide (slows, `guide-data.ts`).
6. The water patch also puts out burning; no text says so (from the code).
7. How-to-play lessons run on real arenas, so hazards strike the learner 8 s into each lesson fight and no lesson names
   them; Practice promises a foe that never hits back. Help now explains hazards; a lesson line may still help.
8. The Eternal Void fight draws the void backdrop but keeps a random element's floor patches (`FIRE x2` and so on), its
   spoken "The stage is fire." line and its hazards (from the code, `tour-match.ts` `matchSeed`). Decide if this is wanted.
9. The DAY / NIGHT badge changes no rule and no Help text explains it (`LUMINANCE_SIM_ON` is false). Luminance belongs to
   another session.

## Rules (not changed)

10. `ambient-effects.ts` says a cast weather replaces the ambient row, but `ambient-weather-step.ts` `windDrift` and
    `over-time.ts` call `weatherEffectRow` with the ambient kind only. Ambient rain or wind therefore still acts during
    the 30-tick telegraph (probe: ambient wind stayed until the stage turned) and under Eclipse, which turns no stage,
    while the SKY badge is hidden (from the code).
