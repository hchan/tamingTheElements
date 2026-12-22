---
status: done
added: 2026-12-20
priority: high
---
# Fix key-bindings-top:8 and picker-bar:88 reds from the 4-worker run

Both reproduce on the PC in a plain short run (not load flakes).

- key-bindings-top.spec.ts:8: test bug. 4c2cc1347 (qa-fix-overflowing-screens-1220) made Settings one viewport tall with the form scrolling inside, so `window.scrollTo` never moved the document (scrollY 0). The spec now scrolls `.settingsForm` and polls form scrollTop plus scrollY.
- picker-bar.spec.ts:88: product layout bug. At 1280x720 the 2v2 partner slot (147 px with its assist chip) ended 3.6 px under the bar (627.0 vs 623.4). The laptop-height `.vsActions` padding in src/ui/styles/picker-compact.css goes 0.3em to 0.1em (bar about 6 px shorter).

Outcome: tests/e2e/key-bindings-top.spec.ts and tests/e2e/picker-bar.spec.ts: before 2 failed (both attempts, job raw-20261221-013707-short-568425); after 14 passed (job raw-20261221-014225-short-23a9e7).
