---
status: done
added: 2026-12-13
priority: high
---

# Nightly red: Help page height 2034 > 2000

Nightly e2e at 9c1acb0 measured 2034 px at 1280x720 (limit 2000). Cause: the open "How to fight" lessons grew (BURN/MEND, Sky, Changing sky,
number-keys note, arena notes). Already fixed on main by d9f2abba2 (help-page-height-over-2000, committed after 9c1acb0): budget raised to
2100 with the reason in the spec; tighter layouts (2025 / 2041) did not get under 2000. No change needed here; this file records the nightly red as closed.
