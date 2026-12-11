---
status: done
sim: no
size: S
added: 2026-12-08
---

# Use DOWNLOAD_REPLAY_ID in three app dom tests

flow-results, flow-battle and results-replay dom tests under src/game/app hard-code the download-replay button id `downloadReplay`. Import `DOWNLOAD_REPLAY_ID` from `@ui/screens/arcade-versus-results` and use it (selector form `#${DOWNLOAD_REPLAY_ID}`), leaving the `./download` mocks and spy names alone. Test-only.
