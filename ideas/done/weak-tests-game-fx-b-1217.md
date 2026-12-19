---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests in src/game/fx, part b

Files cc-view-status through fx-hud-3-mutation-probes (15 candidates, 14 edited) had their `toBeGreaterThan(0)` guards replaced with exact values, each measured twice (identical): cc-view-status, cc-view, chaos-orb-cue, cleanse-view, crimson-fire-cue, cutin-view, defence-rope, defence-trail, defence-view, dust-devil-paint, earth-light (pins the minimum of the breathing curve), echo-afterimage, event-fx, fx-hud-3-mutation-probes. element-colors left as is: its `> 0` is a nonzero-colour check directly followed by a pin test of the four stage colours.

Real production mutations, each failed the touched test and was reverted with git checkout:
- chaos-orb-cue.ts flash ramp 0.3 -> 0.4
- crimson-fire-cue.ts wedge reach x0.9 (first try, reach ramp 2.5 -> 2.0, did not fail: reach is already capped by age 8)
- earth-light.ts breathing floor 0.45 -> 0.35
- dust-devil-paint.ts trigger fling 1 -> 2
- defence-trail.ts `<` -> `<=` in the dot loop
- hit-feel.ts lunge decay 0.75 -> 0.8 (fx-hud-3 test)
- defence-rope.ts `i <= n` -> `i < n`
- cutin-view.ts window centre width/2 -> width/3
- echo-afterimage.ts ECHO_PERIOD_TICKS 125 -> 120
- event-fx.ts light shake 0.0016 -> 0.0017
- cc-view-painters.ts part alpha cutoff (cc-view-status and cc-view)
- defence-fx.ts freed sparks CHIP_SPARKS + 1 (defence-view)
- cleanse-fx.ts fade zeroed (cleanse-view; a `CLEANSE_TICKS - 1` end change was not caught)

Note: cc-view.test.ts pins MAX_CC_SEGS_TOTAL (160), a cap constant. Files left: gem-view onward (alphabetical list from gem-view to status-ring).
