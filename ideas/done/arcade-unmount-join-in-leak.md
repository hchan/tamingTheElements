---
status: done
added: 2026-12-13
priority: medium
---

# arcade-unmount-join-in-leak

unmount() in src/game/app/arcade-versus.ts now calls offJoin, so the join-in document keydown listener no longer outlives the screen (J and Escape were swallowed after leaving the results screen). Test in arcade-versus.dom.test.ts.
