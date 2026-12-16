---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Cover lazily loaded public CSS in the dead-selector guard

tests/repo/css-selectors-referenced.test.ts now also reads public/assets/css/menu-showcase.css and tour-select.css, and treats `scSlot-` and `sc-` as runtime prefixes (built in menu-showcase.ts).
