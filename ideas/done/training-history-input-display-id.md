# training-history-input-display-id

status: done
sim: no
size: S
added: 2026-12-08

Goal: src/game/app/training-history.dom.test.ts still queries the literal `'#inputDisplay'`. Import `INPUT_DISPLAY_ID` from ./input-display and use `#${INPUT_DISPLAY_ID}` so the id lives in one place. Test-only change; input-display.ts is not touched.
