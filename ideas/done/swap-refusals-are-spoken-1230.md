---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A screen reader never hears why a tag was refused

## Goal

"Swap ready in ...", "Can't swap: ..." and "Can't tag right now" were shown and sounded but not spoken, unlike every other
refused press, for either player.

## Files

- `src/game/scenes/swap-feedback.ts`
- `src/game/scenes/swap-feedback.test.ts`

## Outcome

They go through the same path as other refusals (seen, spoken, heard; with two players the line names the player). Test:
`src/game/scenes/swap-feedback.test.ts` (4 cases failed before the fix). Not tried with a real screen reader.
