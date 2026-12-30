---
status: done
added: 2026-12-30
priority: medium
class: visual
---

# Training at 1024x768: the fullscreen button covers the Dash box

Found by a layout hunt. In a small Training arena the action bar boxes grow to their 48 px floor and wrap into two rows,
so the empty end of the bar that the fullscreen button was moved to no longer exists.

## Outcome

Under a 760 px wide arena the button sits under the foe's portrait, as in a fight.
Test: `tests/e2e/training-panel.spec.ts` (long gate; failed with -52 px before the fix).
Screenshot: `.scratch/shots/training-fullscreen-1230/training-1024x768.png`.
