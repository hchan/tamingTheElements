---
status: done
added: 2026-12-12
priority: medium
sim: no
---

# Unit tests for board-open and online-backdrop

Add happy-dom tests for `src/game/app/board-open.ts` (openBoard builds a fresh `#game` host and starts the board run; launchBoard shows the WebGL error, tears down a result for a left screen, and shows the error screen on failure) and `src/ui/screens/online-backdrop.ts` (session counter rotation, garbage recovery, fallback to arena art).

Result: added board-open.dom.test.ts (6 tests) and online-backdrop.dom.test.ts (8 cases); no production bugs found.
