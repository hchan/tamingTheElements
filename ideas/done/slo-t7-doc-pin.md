---
status: done
added: 2026-12-01
sim: no (docs, tests) | size: small | blocked-by: none
---

# SLO doc section and pin test (slo-t7-doc-pin)

Added the "SLO (canonical)" section (`#slo`) to docs/OPTIMISTIC-CI.md, one row per tools/ci/slo.json row, plus the ack command. Fixed three lines that did not mention the SLO or the coordinator-run PC gate. tests/repo/slo-table-pinned.test.ts pins cadences, stages and next commands to slo.json.
