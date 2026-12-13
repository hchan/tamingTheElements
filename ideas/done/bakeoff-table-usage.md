---
status: done
added: 2026-12-13
priority: medium
---

# bakeoff-table usage and read errors

tools/bench/bakeoff-table.ts now prints usage to stderr and exits 2 with fewer than two file arguments, prints a one-line message and exits 2 for an unreadable file, and exits 0 on `--help`. Covered by tests/repo/bakeoff-table.test.ts.
