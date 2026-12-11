---
status: done
sim: no
size: S
added: 2026-12-08
---

# live-browser mirrored() into the lib, with tests

`mirrored(x, y)` in tools/live-browser-match.ts is pure but untestable there (the file imports Playwright and child_process). Move it to tools/live-browser-match-lib.ts and cover draw/draw, draw/win, and both You won / opponent won orders in tests/repo/live-browser-match.test.ts.
