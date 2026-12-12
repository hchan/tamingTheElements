---
status: done
added: 2026-12-12
priority: medium
sim: no
---

# Route Board runs from the Versus and Tour toggle

Follow-up 3 of [board-menu-toggle-ui.md](board-menu-toggle-ui.md). With the `boardMenu` flag on and "Board" ticked, starting from the Versus or World Tour screen opens the Board scene (newBoardRun) instead of the normal fight; unticked or flag off keeps today's path. The decision is a pure helper (`routeForStart` in src/game/app/board-route.ts) with a unit test, wired at the two start callers.

## Done

2026-12-12: `routeForStart` (src/game/app/board-route.ts, unit test board-route.test.ts) decides; `launchBoard` (board-open.ts) starts the Board scene from the Versus (arcade-versus.ts) and Tour (tour.ts) start callers. Flag off or unticked keeps the fight path. No e2e run; follow-up: a DOM test that ticking Board calls the launcher, and leaving the Board scene back to the menu (Esc) is covered by the existing screen teardown only.
