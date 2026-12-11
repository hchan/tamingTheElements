---
status: done
sim: no
size: S
added: 2026-12-08
---

# input-display id constants

Export `INPUT_DISPLAY_ID = 'inputDisplay'` (and optionally `inputListId(side)`) next to `INPUT_DISPLAY_LABEL` in src/game/app/input-display.ts, and use it in replay-viewer.ts (`aria-controls`) and replay-viewer.dom.test.ts instead of string literals. No behaviour change. Follow-up: training-history.dom.test.ts:34 still uses `'#inputDisplay'`.
