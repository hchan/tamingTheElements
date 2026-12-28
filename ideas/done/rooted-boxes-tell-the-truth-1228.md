---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Dash, Charge and the assist chip say when the fight will refuse them

## Goal

While a Snag rope or a stun holds the player's hero, the sim starts no Dash and no Charge, but their boxes on the action bar
still read ready. The assist chip reads `ASSIST ok` while a call would be refused. The bar should say what the fight will do,
in the way the Run box and the Tag box already do.

## Files

- `src/game/hud/action-bar.ts`
- `src/game/hud/assist-indicator.ts`
- `src/game/scenes/Hud.ts`
- `src/game/hud/rooted-boxes-true.test.ts`
- `src/game/hud/assist-indicator-more.test.ts`
- `tests/e2e/assist-hud-shot.spec.ts`

Carried from the merged fight display branch:

- `ideas/done/fight-display-true-1228.md`
- `src/game/hud/fight-display-true.test.ts`
- `src/game/hud/hud-portraits.ts`
- `src/game/hud/tag-call-orbs.test.ts`
- `src/game/hud/tag-fx.ts`
- `src/game/hud/tag-view-draw.ts`
- `src/game/hud/tag-view.test.ts`
- `src/game/hud/tag-view.ts`

## Progress

- Dash and Charge boxes show `Can't dash: rooted` and the like, shaded, as the Run box does.
- Assist chip: how long each refusal lasts, measured over six computer team fights (ticks, 50 per second):
  stunned median 27, p90 92, longest 143; round not in play median 70, longest 280; busy (dash, charge, cast) median 17,
  p90 29, longest 77. The chip now names the first two (`ASSIST STUN`, `ASSIST WAIT`, the Tag box's words) and leaves
  busy alone, where a word would only flicker.

## Outcome

`src/game/hud/rooted-boxes-true.test.ts` runs the real sim (a scripted Snag rope and two computer team fights). With the old
`action-bar.ts` and `assist-indicator.ts`, 2 of its 4 tests fail (the boxes read ready while stunned or rooted; the chip reads
`ASSIST ok`).

PC run of a temporary spec (a Treenoc rope catches Pax in a 2v2): both boxes read `Can't dash/charge: stunned`, then `rooted`,
shaded, and the chip read `ASSIST WAIT` in the round intro and `ASSIST STUN` while stunned. `tests/e2e/assist-hud-shot.spec.ts`
(long gate) passed on the PC with the two new words in its pattern.
