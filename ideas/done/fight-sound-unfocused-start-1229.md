---
status: done
added: 2026-12-29
priority: low
class: bug
size: S
sim: no
---

# A fight that opens in a window out of focus is silent until the focus comes

Phaser suspends the battle's audio on `blur`. A battle created while the window is already unfocused (an online match
found, a rematch) gets no `blur`, so its stage music and samples played in the background.

## Files

- `src/game/scenes/arena-setup.ts`
- `src/game/scenes/arena-audio-unfocused.test.ts`

## Outcome

- `createSceneAudio` suspends the context when the document has no focus and resumes it on the first `focus`.
- Test: `src/game/scenes/arena-audio-unfocused.test.ts` (failed before the fix). Not checked in a real browser.
- Not covered: the page-long context (element hits, casts) when the page was never focused since it loaded.
