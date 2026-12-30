---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# The Daily Challenge card did not say when the day changes, and tester mode showed unsaved medals as earned

## Goal

The Challenges card says, in local time, when the next Daily Challenge starts. A Bonus Stage result shown while tester mode
is on says the medal is not saved.

## Outcome

The card says "The next one starts at <local time> your time." (`nextDailyStartMs`, beside `todayUtc`). The Bonus result
card with tester mode on uses the words of a cheated run ("Not saved: cheats were used.") and shows only the saved totals.
Tests: `src/game/app/challenges-new-day-1228.dom.test.ts`, `src/game/app/tester-cheated-runs.dom.test.ts`.
