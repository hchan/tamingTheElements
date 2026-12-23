---
status: in-progress
added: 2026-12-22
priority: medium
size: S
sim: no
class: chore
---
# Count superseded failed rows by merge subject on main

The failed-row classification (`coord:show --failed`) counted 0 superseded of 57 rows: the runner log keeps only branch names, so a branch deleted after it landed never matched a later rc 0 row. Also derive landed WP ids from `Merge <what> (<WP id>)` subjects on main (`git log main --merges --format=%s`), and take the row's WP id from the subject it was queued with (`~/claudetmp/mq.queue*`) when known.
