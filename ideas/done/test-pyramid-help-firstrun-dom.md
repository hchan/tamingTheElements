---
status: done
added: 2026-12-01
sim: no
size: S
parent: test-pyramid-shift-e2e-down
---

# Shrink first-run-hint and help-controls e2e to render smokes

Slice of test-pyramid-shift-e2e-down item 2. Text asserts of both specs already live in dom tests (`first-run-hint-*.dom.test.ts`, `help.dom.test.ts`, `help-controls.test.ts`). This slice proves the dom replacements red on a break and drops the e2e duplicates, keeping one render smoke (plus the layout-only checks no dom test can make) per spec.
