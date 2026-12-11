---
status: done
sim: no
size: S
added: 2026-12-08
---

# First-run hint card id constant

Export `FIRST_RUN_HINT_ID = 'firstRunHint'` from src/game/app/first-run-hint.ts, use it for `card.id` and in the two dom tests that call `getElementById('firstRunHint')`.
