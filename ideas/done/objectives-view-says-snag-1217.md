---
status: done
added: 2026-12-17
priority: medium
sim: no
---
# objectives view says snag, not capture

Goal: src/core/rules/objectives.ts:76 shows players 'Garrison size: N - you need to capture M more characters' (chapter 2 onward). Player-facing words are Snag, never Capture. Change the text to snag, flip the it.fails pin in results-objectives-words.dom.test.ts (branch ui-words-tests-c-1217) to it(). Text only, no sim state; confirm goldens unchanged.
Test: the words test passes without it.fails.

## Outcome

Chapter 2 objectives text now says snag. Pinned by src/core/rules/objectives.test.ts ("chapter 2 says snag, never capture"); text only, goldens unchanged.
