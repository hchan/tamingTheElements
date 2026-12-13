---
status: done
added: 2026-12-13
priority: medium
---

# deploy-pages-corrupt-status-fail-closed

checkLongGate swallowed a JSON parse failure of an existing status file, so a corrupt file turned the guard off. It now throws regardless of enforce; a missing file still warns in shadow mode.
