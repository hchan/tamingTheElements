---
status: done
added: 2026-12-31
priority: medium
class: bug
size: S
sim: no
---
# A fight that opens in a window out of focus stays silent over its game steps

Phaser's sound manager resumes a suspended context on every game step unless it has seen a `blur`. A fight that opens in a
window already out of focus gets none, so the hold from `fight-sound-unfocused-start-1229` was undone on the next step.

## Files

- `src/game/scenes/arena-setup.ts`
- `src/game/scenes/arena-audio-unfocused-steps.dom.test.ts`
- `docs/qa-regressions/2026-12-31-fight-sound-plays-out-of-focus.md`
- `docs/QA-REGRESSIONS.md`
- `ideas/done/fight-sound-unfocused-steps-1231.md`

## Outcome

The hold now also sets the sound manager's `gameLostFocus`, which the focus clears. Test:
`src/game/scenes/arena-audio-unfocused-steps.dom.test.ts` (Phaser's real visibility handler and sound manager; failed before
the fix). Not checked in a browser.

Looked for and not found: a fight's sound staying silent after the system holds the context in a focused window (Phaser
resumes it on the next step; covered by the second case of the same test).
