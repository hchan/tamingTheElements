---
status: done
sim: no
size: S
added: 2026-12-08
---

# Arcade results change/download id consts

Export `ARCADE_CHANGE_ID` and `DOWNLOAD_REPLAY_ID` next to `ARCADE_REMATCH_ID` in src/ui/screens/arcade-versus-results.ts and adopt them in its two dom tests. Id values unchanged.

Follow-up: src/game/app/arcade-versus.dom.test.ts still uses the literals (another builder edits it).
