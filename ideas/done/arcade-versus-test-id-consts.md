---
status: done
sim: no
size: S
added: 2026-12-08
---

# arcade-versus test id consts

`src/game/app/arcade-versus.dom.test.ts` still used the literals `#arcadeChange` and `#downloadReplay`. Use the exported `ARCADE_CHANGE_ID` and
`DOWNLOAD_REPLAY_ID` from `@ui/screens/arcade-versus-results`. Test-only, one file, no new exports.
