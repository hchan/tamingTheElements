---
status: done
added: 2026-12-13
priority: high
---

# Help page height red (duplicate of help-page-height-over-2000)

Nightly e2e on 9c1acb0 reported `tests/e2e/help-controls.spec.ts` "Help page height at 1280x720" at 2034 px (limit 2000). Cause: the
default-open "How to fight" lessons grew (BURN/MEND, Sky, Changing sky, number-keys note, arena notes). Main already holds the fix
(d9f2abba2, budget 2100 px, see `help-page-height-over-2000`); trimming or merging lessons was tried there and measured 2025 to 2041 px.
No further change; this WP verified the spec is green on main.
