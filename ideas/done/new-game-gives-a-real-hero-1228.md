---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# A new game gives a real hero

## Goal

A new player's story starts with one of the 12 playable races. It could start with Eternal Void (the final boss) or the Dummy (the training target), about 1 time in 7.

## Acceptance

- Over many seeds the starter is one of the 12, and each of the 12 occurs.
- Still one draw from the seeded meta stream; an existing save is not changed.
- `src/core/sim`, goldens and balance baselines are untouched.

## Files

- `src/core/rules/new-game.ts`
- `src/core/rules/new-game.test.ts`
- `src/core/rules/new-game-mutation-1218cg.test.ts`
- `docs/legacy/KNOWN-BUGS.md`
- `docs/PARITY.md`

## Outcome

The starter is drawn from the opponents' pool (`OPPONENT_POOL`, the legacy `charactersArray`). The fault came in with the port: the legacy game left the boss and the Dummy out of that list. Test: `src/core/rules/new-game.test.ts`. A given seed now gives another hero than before.

Left as they are, for a decision: the dev-only Game Master presets still draw from all 14 (legacy drew from the 12); tester mode's "Add every race" adds the Dummy, and its full garrison adds both on purpose; a Snag on the practice Dummy adds it to the garrison, as in the legacy game.
