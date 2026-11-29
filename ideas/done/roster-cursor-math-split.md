---
status: done
added: 2026-11-29
---

# Pure cursor step for the hero picker grid

sim: no | size: small

Extract moveCursor's index math in src/ui/screens/roster-view.ts into nextCursor(cur, n, columns, dx, dy) in src/ui/screens/roster-cursor.ts. A horizontal move clamps to the grid; a vertical move off the grid stays put. Test: src/ui/screens/roster-cursor.test.ts covers the edges and the short last row. It fails without the module.
