---
status: idea
added: 2026-11-27
source: qa-r120-findings
---

# 2v2 results screen overflows 720 px

From QA r120 N1 (medium), still open on main. The 2v2 results description is three lines, so at 1280x720 only Rematch is on screen; "Change fighters" and "Main Menu" sit below the fold with no scroll hint. The 1v1 DEFEAT screen fits but its buttons end near y=715 with no bottom padding.

Idea: shorten the description (or collapse the team list) and add bottom padding to the results screen. Verify with a real-game screenshot at 1280x720 for both 1v1 and 2v2 results.

Code: src/game/app/arcade-versus.ts (results render), results CSS.

Progress (wt-idea-b69): the team result copy was shortened in src/game/app/arcade-versus.ts ("AI (Normal): ..." for "The AI's team (Normal): ...", P1/P2 for local). Still open: the bottom padding on the results screen in main.css (serialised shared file, a later builder), then a real-game 1280x720 screenshot of the 1v1 and 2v2 results.
