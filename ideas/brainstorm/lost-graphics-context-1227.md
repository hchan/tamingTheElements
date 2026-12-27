---
status: idea
added: 2026-12-27
sim: no
size: S
blocked-by: none
priority: medium
---

# lost-graphics-context-1227

Check in a real browser what the player sees when the graphics context is really lost (`WEBGL_lose_context`) in a
running fight, in the menu and while paused, and whether the game recovers once it is restored. `boot/game-guard.ts`
handles it, but only unit tests with fakes keep it covered. Smaller question: with browser storage blocked, does a running
fight still open the pause dialog on Escape and resume?
