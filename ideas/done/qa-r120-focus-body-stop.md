---
status: done
added: 2026-11-27
source: qa-r120-findings
---

# Focus can leave the screen by Tab (BODY stop)

From QA r120 N3 (low), still open on main. Initial focus on the results screen is now Rematch (fixed, arcade-versus.ts:197). Still open: after Main Menu, Tab leaves the page (BODY stop) and wraps to Rematch. The same BODY stop occurs on the main menu (Play, Versus, Online, Settings, Help, BODY) and on Settings, Help, Online and Versus.

Idea: trap or wrap Tab focus inside the active screen so focus never falls to BODY.

Progress 2026-11-28: moved back to brainstorm; finding only, no fix started, no active branch.

Shipped 2026-11-28 (branch worktree-qa-r120-focus): main menu, Settings, Help, Online, Versus and results already had per-screen Tab wraps (idea-b104); startRouter now adds a container-wide backstop wrap so every other route (About, Guide, Garrison, Wiki, Key Bindings, Race, Character) also never reaches BODY. Test: src/ui/router-tab.dom.test.ts (fails without the fix).
