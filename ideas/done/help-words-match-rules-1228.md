---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Help, the hero panel and trap advice now say what the fight really does

## Goal
Find statements the player reads that are not true in the game as shipped, prove each one against the real sim or data
constant, and fix the words (never the rules).

## Files
- `src/game/platform/ability-text.ts`
- `src/game/platform/cleanse-info.ts`
- `src/ui/screens/ability-lessons.ts`
- `src/ui/screens/guide-data.ts`
- `src/ui/screens/help-guide.ts`
- `src/ui/screens/help.ts`
- `src/ui/screens/hero-info.ts`
- `src/ui/screens/race.ts`
- `src/ui/screens/signature-traps.ts`
- `src/ui/screens/signature-traps.test.ts`
- `src/ui/screens/help-magic.dom.test.ts`
- `src/ui/screens/help.dom.test.ts`
- `src/ui/screens/info-screens.test.ts`
- `src/ui/screens/race-words.test.ts`
- `src/ui/screens/race.dom.test.ts`
- `src/ui/misc-5-mutation-probes.test.ts`
- `tests/repo/help-words-match-rules.test.ts`

## Acceptance
- A test fails on each wrong claim and passes with the new words.
- No `src/core` change.

## Outcome
Test: `tests/repo/help-words-match-rules.test.ts` (runs the real sim for the trap, Snag and Dash claims).

- Trap advice fixed for Curomo (Guard does not stop the latch), Lavax (Guard does not stop the pool drip), Echo (the first
  ring hurts too) and Rokcore (only shots damage the shell).
- Snag: the time depends on size, and named sources end it, not fire in general. Dash: a held direction beats the aim.
  The Super lesson no longer reads as "hold the 3 key".

Not changed (core display text, `src/core/data/text-ids.ts`): the Gust and Echo "Fire burns it" lines and the Echo trap line
that mentions only the second ring. `SNAG_DESCRIPTION` there is now unused by the menus. No browser run: the longer Snag,
Dash and advice lines have no screenshot check.
