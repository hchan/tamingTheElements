---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# Guide: the Cleanse card is very tall and mostly empty

## Problem

In Help, Guide, the Cleanse card was seen in a screenshot at about 2047 px tall and mostly empty. The cause was not known then. Other Guide and Help cards need the same check.

## Files

- `src/ui/styles/guide.css`
- `tools/ci/e2e-durations.json`

## Test

`tests/e2e/guide.spec.ts`: every Guide card is as tall as its content.

## Acceptance

No Guide card is taller than its content needs; the test fails without the fix; pictures at normal, high contrast and the Largest display size.

## Outcome

The card grid stretched every card in a row to the tallest one, so Cleanse took the height of the Trap card beside it, which has a long list of traps (2046 px against 264 px at 1280x720). Cards are now as tall as their own text, which also covers the smaller stretch on a few other ability cards. Help has no card grid, so it did not have the fault. The Trap card itself is still long, so its row keeps blank space below the shorter cards.

Test: `tests/e2e/guide.spec.ts` (long gate). It passed with the fix on the PC, and the same check failed with the old stylesheet value added back.
