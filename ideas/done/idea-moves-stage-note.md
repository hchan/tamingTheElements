---
status: done
priority: low
added: 2026-12-08
---

# idea-moves-stage-note

idea:audit and ideas-stale --apply git mv then rewrite but never staged the note/status; an existing brainstorm duplicate made git mv throw. Fix: shared moveToBrainstorm in tools/ci/ideas-stale.ts stages the result and skips duplicates.
