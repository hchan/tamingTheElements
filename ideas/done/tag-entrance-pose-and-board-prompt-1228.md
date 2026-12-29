---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# A melee tag entrance has its cast pose and lunge dust, and the Board's result card names the pad button

## Goal

Two player-visible questions. A hero that enters by tag-in with an entrance attack probably showed no cast pose and no lunge
dust. The Board's fight result card said "Press any key" to a controller player too.

## Files

- `src/game/views/pose-melee.ts`
- `src/game/views/pose-layer.ts`
- `src/game/views/pose-layer-entrance.test.ts`
- `src/game/app/board-result-card.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/board-scene-pad.dom.test.ts`

## Outcome

Entrance: a fault for melee-box attacks only. The box is there on the tick of the tag and is looked at before the arriving
hero has been drawn, so no caster was found and it was never looked at again: no cast pose, no release flare, and for Durrok
and Vortigal no dust or afterimages. The layer now takes a second look after the heroes are drawn. As with a thrown entrance
attack, the cast pose takes over from the slide-in after its first frame. Test: `src/game/views/pose-layer-entrance.test.ts`,
all three cases failed before the fix. Not a fault: thrown entrance attacks already had the pose and flare, and a self or buff
cast has no cast pose whether it comes from a tag or not.

Result card: it now says "Press A to continue" once a pad has been used (`padUsed()`, as the fight captions and skip prompt
do). Only the words were wrong: any pad button already dismissed the card. Test:
`src/game/scenes/board-scene-pad.dom.test.ts`, the pad wording case failed before the fix.
