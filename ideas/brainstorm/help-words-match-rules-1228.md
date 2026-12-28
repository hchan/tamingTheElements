---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Help and tips say only what the fight really does

## Goal
Find statements the player reads that are not true in the game as shipped, prove each one against the real sim or data
constant, and fix the words (never the rules).

## Files
- `src/ui/screens/signature-traps.ts`
- `src/ui/screens/signature-traps.test.ts`
- `src/ui/screens/help-guide.ts`
- `src/ui/screens/guide-data.ts`
- `src/game/platform/ability-text.ts`

## Acceptance
- A test fails on each wrong claim and passes with the new words.
- No `src/core` change.
