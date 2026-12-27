---
status: idea
added: 2026-12-27
sim: no | size: small | blocked-by: none
priority: low
---

# Show the assist key during the fight

Since SIM_VERSION 183 (assist-golive-1227) the partner assist is live in team fights against the computer. In the fight only the HUD chip
("ASSIST ok") shows it; the key (G or a right stick flick) is named on team select and in Help, not on the action bar or in a fight hint.

`src/game/hud/assist-slot.ts` already models an action-bar slot and has no importer (`tests/repo/no-orphan-game-modules.test.ts`).

Acceptance: a 2v2 fight names the assist key on screen, with no overlap in a real-game screenshot.
