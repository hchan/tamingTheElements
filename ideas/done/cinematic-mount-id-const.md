---
status: done
sim: no
size: S
added: 2026-12-08
---

# Cinematic mount id const

Export `CINEMATIC_ID = 'cinematic'` from `src/game/app/flow.ts` beside `RETRY_SAVE_ID`, use it for `mountNode.id` and in `flow-screens.dom.test.ts`. Id value unchanged.

Follow-up: CSS selectors `#cinematic` in `src/ui/styles` stay literals.
