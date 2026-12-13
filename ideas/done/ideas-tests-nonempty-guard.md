---
status: done
added: 2026-12-13
priority: low
---

# Non-empty guards for the ideas repo tests

`ideas-added-date`, `ideas-no-done-twin` and `ideas-no-repeated-lines` only asserted `toEqual([])` on a filtered list, so a moved
ideas path (empty scan) passed. Each now first asserts its scan is non-empty (brainstorm for added-date, ideas/done for the twin
test, `mdFiles(root)` for repeated-lines). Proven by pointing the dir at a wrong path and seeing each guard fail.
