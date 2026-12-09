---
status: done
added: 2026-12-08
sim: no
size: XS
---

# Drop the stale "Legacy TODO" wording on captureNotice

The JSDoc on `captureNotice` (src/ui/screens/objectives.ts) calls the Snag unlock notice a TODO, but it shipped. Reword it and add
`tests/repo/no-todo-in-src.test.ts`, which fails on `TODO` or `FIXME` in tracked .ts files under src/game and src/ui (not *.test.ts).
