---
status: done
priority: medium
added: 2026-12-10
sim: no
size: S
---

# Shadow scan must say when it saw nothing

Slice of rearch-evidence-and-single-pusher (5h caveat). `scanReport` printed `no would-refuse lines` even with 0 shadow log lines and an absent or empty ledger. Now `scanLogCounted` counts every shadow line and the report prints `vacuous: 0 shadow lines, ledger <absent|0 rows>` in that case; the clean line needs shadow lines or ledger rows. Exit stays 0. Tests: tests/repo/evidence-shadow-scan.test.ts.
