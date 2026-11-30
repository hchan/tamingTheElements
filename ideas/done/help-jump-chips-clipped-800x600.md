---
status: done
added: 2026-11-29
sim: no
size: small
---

# Help "Jump to" chip row is clipped on the left at 800x600

Found while screenshotting the Help screen for responsive-spec-red-again-2026-11-29 (headless Chromium, 800x600, `/?manual=1&seed=7#help`, screenshot kept in that builder's worktree `.scratch/resp/help-800x600.png`).

The `.helpJump` nav (src/ui/screens/help.ts:114) renders its label and the first chip cut off at the left edge: the label reads "to" instead of "Jump to", the first chip reads "to fight" instead of "How to fight", and the last chip ("Reading the a...") runs off the right edge. The row looks centred while wider than the viewport, so overflow goes both ways and the left part is unreachable. No spec catches it: responsive.spec.ts only checks `.helpLinks a` and scrollWidth.

Fix: in the help CSS make the chip row wrap (`flex-wrap: wrap`) or `justify-content: flex-start` with horizontal scroll; add a check in responsive.spec.ts that every `.helpJumpBtn` has x >= 0 at 800x600.

Files: the help screen CSS, tests/e2e/responsive.spec.ts.

Done 2026-11-29: help.css narrow-window block makes the chip grid three shrinkable columns; CSS check in help.dom.test.ts. The responsive.spec.ts bounding-box check stays with the builder holding that file.
