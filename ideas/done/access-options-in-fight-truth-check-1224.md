---
status: done
class: bug
added: 2026-12-24
priority: medium
size: M
sim: no
---

# Accessibility options: do they do what they say during a fight?

Audit every Settings > Accessibility option (Reduce motion, High contrast) in every place a fight happens or ends
(Versus, two-player, online, World Tour, Training, Board, Replay Viewer, results pages). Fix at most five proven
player-visible problems, each with a test that fails without the fix.

## Outcome (2026-12-24)

One real problem, fixed. With High contrast on, every bench hero frame was the same white, ready to tag or not; with Reduce
motion also on, nothing but the small tag pill told them apart. A ready frame is now thick white and a waiting one thinner
grey. Test: `src/game/hud/hud-portraits.test.ts`.

Follow-up the same day, three more fixes:

- Saved "Reduce motion: off" now wins over the system's preference in the style files, which no longer ask the system
  themselves (four small fades left, see below). Test: `tests/repo/css-reduced-motion.test.ts`.
- High contrast on the Board: legal moves are white on ink, element marks sit on an ink disc, and squares in reach get corner
  brackets (computed over the floor art, the old marks were as low as 1:1). Test: `src/game/scenes/board-paint.test.ts`.
- High contrast on the action bar: a ready slot has a thick white frame and a waiting one a thin grey frame (the old waiting
  frame was 1.4:1). Test: `src/game/hud/action-bar-slot-art.test.ts`.

The results pages already meet the need and were left (white text at least 4.2:1 on the brightest pixel behind it, computed
from the art and scrim colours; buttons are outlined), as were the Board's tokens (bone on ink 16:1), selection (12:1) and
cursor (20:1).

Reduce motion is honoured by the shake, particle, flash, cut-in, banner, weather and Board effects, and on the DOM pages.
The system's reduced-motion and more-contrast preferences apply when no choice is saved, a Settings change applies to the
next fight, and hit flashes are capped at 3 a second (all by reading the code). Smaller gaps:
[access-options-in-fight-leftovers-1224](../brainstorm/access-options-in-fight-leftovers-1224.md).

A browser run on the PC passed 4 of 4 checks: the Board, action bar, bench chips and results page were pictured with High
contrast on, and a saved "Reduce motion: off" kept the menu mist moving on a system that asks for less motion.
