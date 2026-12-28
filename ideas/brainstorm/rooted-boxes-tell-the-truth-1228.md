---
status: idea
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

## Progress

- Dash and Charge boxes show `Can't dash: rooted` and the like, shaded, as the Run box does.
- Assist chip: how long each refusal lasts, measured over six computer team fights (ticks, 50 per second):
  stunned median 27, p90 92, longest 143; round not in play median 70, longest 280; busy (dash, charge, cast) median 17,
  p90 29, longest 77. The chip now names the first two (`ASSIST STUN`, `ASSIST WAIT`, the Tag box's words) and leaves
  busy alone, where a word would only flicker.

## Outcome
