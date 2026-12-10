---
status: done
added: 2026-12-08
sim: no
size: S
---
# pc-gate-failure-split

Split the log and failure parsing block out of tools/ci/pc-gate-logic.ts into tools/ci/pc-gate-failure.ts, re-exported from pc-gate-logic.ts so no importer changes. pc-gate-logic.ts ends under 300 lines (272); test: tests/repo/pc-gate-failure.test.ts.
