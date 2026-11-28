---
status: done
added: 2026-11-27
source: qa-r120-findings
---

# Tour fight 1 Loading interstitial lasts over a second

From QA r120 N9 (info), still open on main. Tour fight 1 shows a Loading... interstitial for over a second between the stage briefing and the arena. Same heading is shown in arcade-versus.ts, flow.ts, tutorial.ts and tour.ts (src/game/app).

Idea: measure the load time; if it is a preload that can start during the briefing, start it there so the arena appears without the interstitial.

Shipped: src/game/app/tour-preload.ts warms the arena chunks while the stage briefing is shown; startBattle reuses them (tour-preload.test.ts).
