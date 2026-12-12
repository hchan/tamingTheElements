---
status: done
priority: medium
added: 2026-12-12
sim: no
size: S
blocked-by: board-move-to-fight-e2e (running; it may write to the parent's Progress log)
---

# archon-board-layer-closeout

Goal: Close the parent idea archon-board-layer. Slices A to F are built (see its Progress log, plus done/board-menu-toggle-ui.md and done/board-run-routing.md). Only two items are left: the owner-gated menu placement and the e2e move-to-fight round trip, which board-move-to-fight-e2e is running now. Add a final status line, file the owner-gated remainder as its own `kind: owner` idea, and `git mv` the parent to ideas/done. Docs only.

Files: ideas/brainstorm/archon-board-layer.md, ideas/brainstorm/board-menu-placement-owner.md

Test: tests/repo ideas-queue and ideas-links tests pass (they check moved links).

Acceptance: the brainstorm count falls by 1 net (−1 parent, +1 owner idea, which is hidden from builders); no code edits.

Done (2026-12-12): the work was done by merge 780c1c53b (Merge board closeout and HP rounding, archon-board-layer-closeout-wp).
