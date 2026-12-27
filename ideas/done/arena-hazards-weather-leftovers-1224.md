---
status: done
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

## Outcome (2026-12-27, arena-hazards-leftovers-1227)

View and wording only: no rule, balance or `src/core` change.

- Items 1, 2 and 3: already fixed before this pass by `ideas/done/hazard-warnings-match-hits-1225.md` (the rockfall warning
  covers the feet region that is hit, the lava column and fallen rock fade with the active ticks, the dust plays all its
  ticks). Tests: `src/game/fx/hazard-view.test.ts`. Checked here in the real game on the PC.
- Item 5: fixed. The water hazard is `RIPTIDE`; `TIDE` is only the slowing status chip. Test:
  `src/game/fx/hazard-view.test.ts` (no hazard word is also a status chip word).
- Item 6: fixed. Lesson 9 says any burning goes out. Tests: `src/game/app/tutorial-steps.test.ts` (words),
  `tests/repo/help-arena-hazards.test.ts` (the patch does put burning out).
- Item 7: fixed. Lesson 1 says to step out of a lane marked LAVA. Test: `src/game/app/tutorial-steps.test.ts`.
- Item 9: fixed in the Guide's weather section: the DAY and NIGHT badge is scenery and changes no rule. Tests:
  `src/ui/screens/help-arena-hazards.dom.test.ts` (the line shows), `tests/repo/help-arena-hazards.test.ts` (fails when a
  light or dark rule goes live, so the line gets rewritten).
- Item 4: declined. Element advantage (1.25) times the patch (2) is 2.5, which equals the cap, so the patch still doubles.
  Only advantage plus a favouring weather reaches the cap (the patch then adds about 1.67x): a rare stack, and a caveat
  would clutter the chip and the lesson.
- Item 8: declined. The patches, the hazards and the spoken stage line agree with each other and with what happens; only
  the painted backdrop differs, and changing that needs a sim rule.
- Item 10: not done, it is a sim rule. Ambient rain and wind still act during the telegraph and under Eclipse while the SKY
  badge is hidden.
