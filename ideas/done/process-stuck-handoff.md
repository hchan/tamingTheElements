---
status: done
added: 2026-11-28
---

# Stuck state goes into the handoff file

When ESCALATE fires, append the stuck state and what was tried to the newest `~/claudetmp/handoff/*.md` so the SessionStart hook prints it after a
compaction or restart. Also point the `feedback-fix-failures-unprompted` memory at rule 8.

## Shipped

Stop hook ESCALATE now appends a STUCK section to the newest handoff file (`TTE_HANDOFF_DIR`, default `~/claudetmp/handoff`), tested. Still open: point the `feedback-fix-failures-unprompted` memory at coordinator-loop rule 8 (memory lives outside the repo).

## Progress

2026-11-29: hook change and test were already on main; verified. The memory pointer lives outside the repo and is the coordinator's to update.
