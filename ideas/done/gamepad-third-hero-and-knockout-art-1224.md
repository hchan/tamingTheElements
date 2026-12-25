---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---
# Gamepad: honest Y label, a way to tag the third hero, knockout art only after a knockout

Three screen-audit findings. Settings calls the gamepad Y row "Snag", but in a match Y lays a Trap. In a 3v3 match no pad
button tags the third hero until a knockout, while the keyboard has one. The results screen shows knockout art for a loser who
ran out of time or gave up.

## Outcome

All three findings were real and are fixed. No `src/core` change.

- **Gamepad labels:** rows are named for what the button does in a menu match (Trap, Dash, Guard, Super), so they stay right after a rebind. Test: `src/game/app/help-controls-truth.test.ts`.
- **Third hero:** the right stick held to any side (past half travel) plus Tag brings it in, only while a second benched hero can come in; otherwise Tag is unchanged. It follows a rebound Tag button. Tests: `src/game/input/pad-tag2.test.ts`, `src/ui/screens/help-controls.test.ts`.
- **Knockout art:** the result carries `knockout` only when every hero of the losing side is down; time over, giving up and the computer conceding keep the plain card. Tests: `src/game/app/arcade-knockout.test.ts`, `src/game/app/arcade-results-view.dom.test.ts`.

**Right-stick clash:** the Assist flick also uses the right stick. It is off (`ASSIST_ENABLED = false`) and its code is untouched. With assist on, Tag stays Tag 1 and Help says no gamepad button brings the second benched hero, so turning assists on needs a new pad input for it.

**Left as is:** the old one-hero garrison match, which the main menu does not link to, still snags on Y.

Screenshots (PC, throwaway spec): `.scratch/shots/settings-gamepad.png`, `.scratch/shots/help-gamepad.png`, `.scratch/shots/results-win-on-time.png`, `.scratch/shots/results-loss-on-time.png`, `.scratch/shots/results-win-by-ko.png`. Not tried with a real gamepad.
