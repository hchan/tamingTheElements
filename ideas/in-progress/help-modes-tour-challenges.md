---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# help-modes-tour-challenges

## Goal

Help "Ways to play" `MODES_COPY` in `src/ui/screens/help-guide.ts` and the README features bullet (~line 19) omit World Tour's Challenges card (Daily Challenge, Survival, Ladder; `onChallenges` in `src/ui/screens/tour.ts`). Extend the World Tour line and the README bullet. No Classic, Arcade, ruleset or Capture words.

## Test

`src/ui/screens/help-guide.test.ts`: MODES_COPY mentions Challenges, Daily Challenge, Survival and Ladder, and the banned-words check still passes.

## Acceptance

Help and README mention the Challenges card in player words.
