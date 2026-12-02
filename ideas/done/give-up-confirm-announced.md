---
status: done
added: 2026-12-01
source: scout c4 refill7a
sim: no
size: S
---

# Announce the Give up confirm step

Arming Give up in `src/game/a11y/pause-dialog.ts` swaps the focused button text with no live-region announcement, so screen-reader users miss "press again to confirm". Fix: a visually hidden `role=status` (`aria-live=polite`) region in the dialog gets the confirm text when armed and clears on disarm or close.
