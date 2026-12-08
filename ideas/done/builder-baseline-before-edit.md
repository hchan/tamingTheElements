---
status: done
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# Builders run the before-fix baseline before editing source

The keyboard-save flake builder edited source first and so contaminated its own before-fix baseline.
Rule: run the before-fix repeat/e2e baseline BEFORE any source edit, record it in .scratch/, then edit.
Add it to the builder procedure and a check or template line. Test: procedure text pinned.

Sim: no
