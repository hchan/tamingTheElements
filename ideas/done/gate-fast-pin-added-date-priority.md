---
status: done
priority: high
added: 2026-12-08
---

# gate:fast pin table lists ideas-added-date and ideas-priority

Main went red (PC gate freeze) because `tests/repo/gate-fast-ideas-pins.test.ts` found two tree-reading ideas tests, `ideas-added-date` and `ideas-priority`, missing from `IDEAS_PIN_TESTS` in `tools/ci/gate-docs-only.ts`. Both are added, so gate:fast and the docs-only path run them.
