---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# Help texts match the moves that went live since 2026-12-24

## Problem

Orbs, the Guard feint, partner assist and the delayed team Hyper went live after the last full text check.
Some texts may state the old rules, and some new rules may not be written anywhere in the game.

## Files

- `src/game/platform/ability-text.ts`
- `src/game/platform/cleanse-info.ts`
- `src/game/app/tutorial-steps.ts`
- `src/ui/screens/guide-data.ts`
- `src/ui/screens/help.ts`
- `src/ui/screens/help-controls.ts`
- `src/ui/screens/help-guide.ts`
- `src/ui/screens/key-bindings.ts`

Texts only; the rules in the core are not changed.

## Test

A unit test per fixed text, failing on the old text, with numbers taken from the core constants.

## Acceptance

Every rule claim in the player-facing texts matches the constant or rule in `src/core`.

## Outcome

Fixed on 2026-12-27: orb cap, start and gain; what Cleanse ends; the shared wait after Partner Cleanse and Bench Heal;
the Guard feint on the Guide card and tooltip; the double-press Dash and two-attack Super; the once-a-round full-meter
Super; the Assist risks; the G key named for Assist while G is bound elsewhere; the orb cost in the Practice Cleanse lesson.

Tests: `tests/repo/help-new-moves-texts.test.ts` (numbers against core), `src/ui/screens/help-new-moves-texts.test.ts` and
`src/game/app/tutorial-steps.test.ts` (texts).

Counter swap is not live (`COUNTER_SWAP_ENABLED` is false), so no text mentions it. No rule looked like a bug.

The key screen now says that binding G stops the keyboard Assist call (`src/ui/screens/key-bindings.dom.test.ts`).

Still not written in the game: the
last-10-seconds Super is only hinted at ("late on"), without its damage or hold time.
