---
status: done
added: 2026-11-29
---

# Split openTesterPanel

`openTesterPanel` in `src/ui/tester/panel.ts` was 178 lines. The option definitions, `createOptionRow`, the row wiring (`addRow`), the Options and
Arcade battle fieldsets and `changeKeep` now live in `src/ui/tester/panel-options.ts` (`buildOptionBoxes`, `changeKeep`, `createOptionRow`). The DOM
(ids, classes, order) is unchanged. Supersedes [merge-tester-panel-splits](merge-tester-panel-splits.md).
