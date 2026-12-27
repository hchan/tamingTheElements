---
status: done
added: 2026-12-27
priority: medium
class: visual
sim: no
---
# Recent fight screen changes looked at in the real game, and their overlaps fixed

Several recent player-facing changes passed unit tests but nobody has seen them in the real game.

- Supers cast up, down and left (a beam, the Tidal Wave, a burst or quake).
- The Practice Cleanse prompt and its tooltip.
- The team combo tally together with the join-in prompt.
- Grey damage numbers that land close together.
- The Ladder card for rungs 7 and 8, if it is on main.

Goal: a real-game picture of each; fix what a player would call wrong, each with a unit or DOM test that fails without the fix.

## Files

- `ideas/done/unseen-screens-look-check-1227.md`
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

## Outcome

Looked at in real-game pictures at 1280x720.

Fine, no change:

- Super beam and quake cast up, down and left (`.scratch/remote-e2e/20261227-182935-short-779cf5/fetch/.scratch/shots/unseen-super-beam-up.png`).
- Tidal Wave hits the foe in all three directions; its painted shape mirrors the sim (`src/game/fx/super-area.test.ts`).
- Cleanse prompt and tooltip, normal and high contrast with reduced motion (`.scratch/remote-e2e/20261227-182935-short-779cf5/fetch/.scratch/shots/unseen-cleanse-tooltip-normal.png`).
- The combo tally never covered the join-in prompt.
- Ladder rungs 7 and 8, normal and high contrast (`.scratch/remote-e2e/20261227-191402-short-fb982d/fetch/.scratch/shots/unseen-ladder-rung7-normal.png`).

Faulty, fixed, each with a test that fails without the fix:

- Camera shake never put the scroll back, and the action bar slid with it (`src/game/fx/camera-shake.test.ts`, `src/game/hud/screen-box.test.ts`).
- Damage numbers went behind the join-in prompt and stacked under the top HUD (`src/game/hud/hud-numbers.test.ts`).
- Word call-outs passed behind the join-in prompt (`src/game/hud/hud-numbers.test.ts`).
- Number pops near the top hid behind the prompt, pips and status chips (`src/game/fx/shock-numbers.test.ts`).
- A word pushed down by a status chip printed on the call-out below it (`src/game/fx/ability-aura-view.snag.test.ts`).
- Damage numbers went behind the status chips and the DAY / NIGHT badge (`src/game/hud/hud-numbers.test.ts`; after picture `.scratch/remote-e2e/20261227-221708-short-715802/fetch/.scratch/shots/unseen-combo-join-hc-rm-y240.png`).

Not seen, or left as it is:

- The Tidal Wave's painted wall is faint and under the cut-in, so its facing could not be judged by eye for up and down.
- Several grey numbers landing at once were not captured in a real fight; only the unit test covers that.
- One frame of action bar shift after a stall of more than a second (the shake guard in `src/game/views/pose-shake.ts`): left as it is.
