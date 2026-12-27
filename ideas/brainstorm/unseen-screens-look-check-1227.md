---
status: idea
added: 2026-12-27
priority: medium
class: visual
sim: no
---
# Recent fight screen changes get a real-game look

Several recent player-facing changes passed unit tests but nobody has seen them in the real game.

- Supers cast up, down and left (a beam, the Tidal Wave, a burst or quake).
- The Practice Cleanse prompt and its tooltip.
- The team combo tally together with the join-in prompt.
- Grey damage numbers that land close together.
- The Ladder card for rungs 7 and 8, if it is on main.

Goal: a real-game picture of each; fix what a player would call wrong, each with a unit or DOM test that fails without the fix.

## Files

- `ideas/brainstorm/unseen-screens-look-check-1227.md`
- `tests/e2e/zz-unseen-screens-look-shot.spec.ts`
- `src/game/fx/super-area.ts`
- `src/game/fx/super-area-view.ts`
- `src/game/fx/super-area-pictures.ts`
- `src/game/hud/hud-numbers.ts`
- `src/game/hud/damage-number-math.ts`
- `src/game/hud/hud-combo.ts`
- `src/game/app/join-in-screen.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/action-bar-tips.ts`
- `src/ui/screens/tutorial-overlay.ts`
- `src/game/fx/camera-shake.ts`
- `src/game/hud/screen-box.ts`
- `src/game/hud/screen-box.test.ts`
- `src/game/hud/hud-numbers.test.ts`
- `src/game/fx/camera-shake.test.ts`
- `src/game/fx/shock-numbers.ts`
- `src/game/fx/shock-numbers.test.ts`
- `src/game/hud/orb-clear.ts`
- `src/game/fx/ability-aura-view.ts`
- `src/game/fx/ability-aura-view.snag.test.ts`
- `src/game/fx/pop-lanes.ts`
