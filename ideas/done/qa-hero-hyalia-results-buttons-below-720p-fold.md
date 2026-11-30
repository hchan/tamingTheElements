---
status: done
added: 2026-11-27
---

# Tall result cards push Change fighters / Main Menu below a 720p viewport

Heroes with tall KO stills or win portraits (hyalia, quarrak, zephra, sindarosa on loss; roster24 win cards) put the secondary buttons at y 750 (viewport 720); Rematch is cut off on win screens. The page scrolls (document scrollHeight 789) but the primary action is not visible without scrolling.

Evidence: .scratch/qa-rerun-2/hyalia-lose-results-late.png, hyalia-win-results.png, quarrak-lose-results.png (1280x720, headless Chromium, seed 7, vs fiara).
Suspected cause: Result card sizing in the match-end CSS (still width min(300px,60vw) at src/game/fx/ko-still.ts:27 and the win portrait box); cap card height by viewport.
Severity: Minor

Done: fixed in b857d2567 (RESULT_STILL_SIZE max-height min(300px,24vh), shared by KO and victory stills; unit test in src/game/fx/ko-still.test.ts, e2e "hyalia win/lose: results buttons stay inside 1280x720" in tests/e2e/victory-still.spec.ts). Re-verified 2026-11-29 on main with 720p screenshots attached.
