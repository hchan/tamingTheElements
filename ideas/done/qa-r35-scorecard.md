---
status: done
added: 2026-11-14
---

Closed as stale: point-in-time QA scorecard of an old dev build, superseded by later QA rounds (same as qa-r10-scorecard-and-status); open items were re-filed as separate ideas.

# QA r35 scorecard (headless Chromium SwiftShader, test build of main e7246dcf)

Scores 0-5 vs Street Fighter / MvC (r34 was 3 / 3.5 / 4).

- Fun: 3 (unchanged). Charge, snag, tag and supers vary the fight; plain hits now carry a visible streak counter but still feel light next to SF.
- Graphics: 3.5 (unchanged). Four stages are distinct (lava, ice, olive earth, violet air); the fighters still sit flat on busy floors.
- Readability: 4 (unchanged). Streak counter and tag HUD help; the first-run card and PAX IN! still crowd the opening.

Verified: menu, Versus hero select, 1v1 Fire/Water/Earth/Air (real time), 2v2 tag swap on lava, super, Tour, Help at 1280x720, 844x390, 667x375. No console errors. e2e touch-fight-layout (17), first-run-hint, app-flow pass.

r34 re-checks: see qa-r35-r34-recheck.md. Screenshots: ~/claudetmp/qa35/ (S-*.png contact sheets, rt-*, tag-1280-*, intro-*, hit-*, super-*).
