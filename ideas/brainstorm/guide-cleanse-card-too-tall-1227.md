---
status: idea
added: 2026-12-27
priority: medium
class: bug
---
# Guide: the Cleanse card is very tall and mostly empty

## Problem

In Help, Guide, the Cleanse card was seen in a screenshot at about 2047 px tall and mostly empty. The cause was not known then. Other Guide and Help cards need the same check.

## Files

- `src/ui/styles/guide.css`

## Test

`tests/e2e/guide.spec.ts`: every Guide card is as tall as its content.

## Acceptance

No Guide card is taller than its content needs; the test fails without the fix; pictures at normal, high contrast and the Largest display size.
