---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Back to the results no longer offers a chapter already begun

## Goal

Browser Back and reload around a result screen and a reward: nothing lost, repeated or out of date.

## Files

- src/game/app/flow-results.ts
- src/game/app/results-back-after-chapter.dom.test.ts

## Outcome

After a fight met the chapter's objectives, beginning the next chapter and pressing Back showed "Open Current Objectives to begin
chapter 2" again. The results now drop that line when the save has moved to another chapter. Test:
`src/game/app/results-back-after-chapter.dom.test.ts` (failed on the old code). No real-browser run.
