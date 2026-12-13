---
status: done
added: 2026-12-13
priority: medium
---

# Nightly red: Help page height

Nightly e2e on 9c1acb0 measured 2034 px (limit 2000) in `tests/e2e/help-controls.spec.ts`. Cause: the open "How to fight" lessons grew.
Already fixed on main by d9f2abba2 (budget raised to 2100, content growth documented, merge attempts recorded in
`ideas/done/help-page-height-over-2000.md`). This WP made no source change; it only re-verified the spec on main.
