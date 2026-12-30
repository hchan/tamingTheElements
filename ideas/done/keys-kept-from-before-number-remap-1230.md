---
status: done
class: bug
added: 2026-12-30
priority: medium
size: small
sim: no
---

# Key settings saved before the number-row remap keep both Tag keys and get no false "keys moved" note

## Goal

Load key records as the game wrote them before 2026-12-12 and check that nothing is lost or said wrongly.

## Files

- `src/game/platform/input/bindings.ts`
- `src/game/platform/input/keys-moved-note.ts`
- `src/game/platform/input/bindings-old-save.test.ts`

## Outcome

- A player who had rebound only the letter of Super (or Trap) kept its old number, which is Tag 1's (or Tag 2's) new one, so
  that Tag was left with no key. It now stays on its old number.
- A player on the old fighting-game preset was told "The number keys moved" although none of their keys had. The note now
  shows only when a stored key really moves.

Test: `src/game/platform/input/bindings-old-save.test.ts`. No browser run.
