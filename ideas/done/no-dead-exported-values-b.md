---
status: done
sim: no
size: S
priority: low
added: 2026-12-16
---

# No dead exported values (b)

Repeat the dead exported const/function scan of no-dead-exported-values-a on the remaining src/game non-test files (after src/game/app/board-cursor.ts, alphabetical). Remove the `export` keyword or the code when no file, test included, imports the name; report names used only in their own file.

Closed 2026-12-16: not needed unless a tool finds some (the first half, no-dead-exported-values-a, found zero dead exports).
