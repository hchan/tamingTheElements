---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Beating the Void through the Bonus Stage skips the World Tour clear count

`TourController.afterFight` (src/game/app/tour.ts) takes the bonus path after the ninth win and never calls `set()`,
the only place that records a clear, so the final win adds nothing to the clear counter or the Tour title.

Goal: record the clear on the bonus path too, exactly once. Test in src/game/app/tour-clears.dom.test.ts.
