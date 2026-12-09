---
status: done
sim: no
size: S
added: 2026-12-08
---

# online-chat.ts: use shared `el` helper

`paintLine` and `mountReportButton` in src/game/app/online-chat.ts use raw `document.createElement`; use `el` from `@ui/dom`. DOM output identical.
