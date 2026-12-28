---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Pausing while a second player picks a hero keeps their highlight

## Goal

Walk today's joined branches together and fix player-visible bugs that only show when they act at once. Found: a local fight's resume drops focus (so Player 1 gets the keys back), which also dropped the friend's highlighted hero in the join-in picker; their pick key then did nothing and their next move jumped to the first hero.

## Acceptance

- A dom test with the real pause dialog, join-in picker and keyboard agent fails without the fix.
- Space still attacks for Player 1 behind the picker.

## Files

- src/game/a11y/pause-dialog.ts
- src/game/app/join-in-pause.dom.test.ts
- ideas/done/todays-fixes-work-together-1228.md

## Outcome

One bug: resume now gives the join-in picker's highlighted hero its focus back, and Player 1 still attacks with Space. `src/game/app/join-in-pause.dom.test.ts` failed on the highlight without the fix. The key press, loading page, results and frame-rate pairs were read through with no other fault found. No browser run.
