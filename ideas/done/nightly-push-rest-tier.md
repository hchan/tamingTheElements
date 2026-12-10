---
status: done
priority: medium
added: 2026-12-09
---
# nightVerdict ignores rest-tier runs

Goal: `nightVerdict` returns not-run for a rest-tier status (tierOf), so a rest-tier pass is not pushable nor the second-chance sha; `project` carries `tier`.

Done 2026-12-09: nightVerdict returns not-run for rest tier; project carries tier; the two it.fails are plain it.
