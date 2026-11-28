---
status: brainstorm
added: 2026-11-28
---

# Stuck state goes into the handoff file

When ESCALATE fires, append the stuck state and what was tried to the newest `~/claudetmp/handoff/*.md` so the SessionStart hook prints it after a
compaction or restart. Also point the `feedback-fix-failures-unprompted` memory at rule 8.
