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

Reduce motion is honoured by the shake, particle, flash, cut-in, banner, weather and Board effects, and on the DOM pages.
The system's reduced-motion and more-contrast preferences apply when no choice is saved, a Settings change applies to the
next fight, and hit flashes are capped at 3 a second (all by reading the code). Smaller gaps:
[access-options-in-fight-leftovers-1224](../brainstorm/access-options-in-fight-leftovers-1224.md).
