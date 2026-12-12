---
status: done
added: 2026-12-12
priority: medium
sim: no
---

# Board run: browser proof of the Board toggle path

Prove in a real browser that a player can open Versus with `?ff=boardMenu`, tick Board, start, land on the Board scene and press Esc to get back to the menu. Covered by dom tests for the routing (`src/game/app/board-route-screens.dom.test.ts`) and one Playwright spec (`tests/e2e/board-toggle.spec.ts`) that saves a screenshot.

## Progress
- 2026-12-12: dom tests and spec written; Esc-on-Board bug fixed in arcade-versus.ts. PC run passed 1/1 but the router exited 99 (tested sha ee8b8c2, HEAD differed); rerun on the committed HEAD, then move to done.
- 2026-12-12: rerun on committed HEAD 0e2e805: e2e ran on PC (job raw-20261212-073012-short-2081aa, sha 21cf750 = snapshot of HEAD 0e2e805) -> exit 0, 1 passed. Done.
