---
status: done
added: 2026-11-30
priority: low
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Lobby panel: owed real-game screenshot (1 row and 3+ rows)

Owed by lobby-11-lobby-panel-polish and lobby-10b. Spec `tests/e2e/online-lobby-shots.spec.ts` (canned `?lobbyDemo=1`, no network) writes shots to `.scratch/lobby-panel-screenshot-owed/`.

## Findings

Run 2026-11-30: `SHOT_DIR=.scratch/lobby-panel-screenshot-owed corepack pnpm e2e -- tests/e2e/online-lobby-shots.spec.ts`,
`e2e ran on: PC (job 20261130-120235-short-a8c80c, short lane) -> exit 0`. Shots read: rows4-720, rows4-600, rows1-720 (plus -panel crops).

- Legible at 1280x720: 4 rows, bold names, element and ping text, Join buttons, Host a game; dividers visible; no clipping.
- 1 row at 720: clean; Host sits directly under the row.
- Banned words (Classic/Arcade/ruleset/Capture): none in the page text (asserted by the spec).
- Not exercised: the "Find an opponent" subline is not visible in the 4-row shots (hidden by `onlineLobbyLong`, as designed); the 1-row shot also shows no subline, so check that the subline exists in the real Online screen above the panel (the demo route mounts only the panel).
- Minor defect at 1280x600 with 4 rows: the list's 40vh max-height clips the last row (Boulder's Join button cut in half, no visible scroll affordance) and Host a game butts against it. Suggest a scroll hint (fade or scrollbar) or max-height 45vh; follow-up idea filed below.
- The 1-row shot is made by removing rows in the DOM (demo has fixed 4 rows); a real 1-row state would match since class and row markup are the same.
