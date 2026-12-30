---
date: 2026-12-30
report: "Key settings from before the number keys moved could leave Tag 1 or Tag 2 with no key, and claim keys had moved when none had"
cause: "A rebound action still held the old number that became the Tag's new default ([idea](../../ideas/done/keys-kept-from-before-number-remap-1230.md))"
test: "src/game/platform/input/bindings-old-save.test.ts"
screenshot: "none"
---

Found by loading old-format key records; the table in docs/QA-REGRESSIONS.md is generated from these files.
