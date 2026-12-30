---
status: done
added: 2026-12-29
priority: low
class: bug
size: S
sim: no
---
# A tab shown again in a window out of focus stays silent in a fight

Phaser resumes the sound 100 ms after a tab is shown again, also when the window does not have the focus (uncovered while
another app has the keys), so a fight left in the background played its music again.

## Files

- `src/game/scenes/arena-setup.ts`
- `src/game/scenes/arena-audio-shown-unfocused.dom.test.ts`

## Outcome

The battle suspends the context again after Phaser's resume; the focus brings the sound back. Test:
`src/game/scenes/arena-audio-shown-unfocused.dom.test.ts` (Phaser's real visibility handler and sound manager; failed before
the fix). Not checked in a browser.
