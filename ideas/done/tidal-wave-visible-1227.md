---
status: done
added: 2026-12-27
priority: medium
class: visual
sim: no
---

# A player can see the water super travel the way it was cast

Curomo's super hits for 120s but no wave can be made out.

## Cause

- The sim frees the wave entity on the tick it lands its one hit, and the view dropped the wall with it.
- A wave is live for only a few ticks before contact, all of them under the 600 ms cut-in (depth 20); the wall sits at depth -0.15.

## Plan (render only)

- Before contact the wall and its crest are drawn over the cut-in.
- After contact the spent wave keeps travelling and fades (it can no longer hurt anyone, so it has no hit area to match).
- A foam crest whose curls point the way it travels, and darker trailing water.

## Files

- `src/game/fx/super-area.ts`
- `src/game/fx/super-area-view.ts`
- `src/game/fx/super-area-paint.ts`
- `src/game/fx/tide-crest.ts`
- `src/game/fx/cutin-gate.ts`
- `src/game/fx/cutin-view.ts`
- `src/game/fx/super-area.test.ts`
- `src/game/fx/super-area-view.test.ts`
- `src/game/fx/tide-crest.test.ts`

## Outcome

- The wall and a ragged foam crest are drawn over the cut-in until the wave hits. From the hit on the wall is under the fighters and damage numbers, and the spent wave rolls on for 24 game ticks, fading. The sim is unchanged.
- The spent part has no hit area (the sim has freed the wave). The rim and the high-contrast outline are drawn only while it can hurt.
- Beam, vortex and quake do not share the cause (they are not freed on contact), so they are unchanged.
- Tests: `src/game/fx/super-area.test.ts`, `src/game/fx/super-area-view.test.ts`, `src/game/fx/tide-crest.test.ts`.
- Real-game picture (local, not committed): `.scratch/remote-e2e/20261227-224749-short-46ccde/fetch/.scratch/shots/tide-plain-right-2mid.png` (the other directions, frames and the high-contrast set are beside it).
- Not checked: the other tide heroes (morblass, ishimi, nykra, glimmaw, abyssor) in a real game, and how the motion feels at full speed.
