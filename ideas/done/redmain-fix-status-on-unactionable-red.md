---
status: done
added: 2026-12-01
source: gate-red-streak-no-fix slice C
---

# redmain:fix writes a status on every red pass

During a 12-run red streak `redmain:fix` wrote no `tte-gate/redmain-status.json`: its quiet exits (off, outside window, wait-gate, lock held, known reds only) return without saving, so a red it could not act on looked like silence.

Fix: every pass that sees a red main writes a status with an explicit `outcome` (`acted` or `cannot-act:<reason>`) and prints `RED redmain:fix cannot act: <reason>`; a green main writes `green`; a pass never ends without a status. IO stays injectable; test in tests/repo/redmain-fix-status.test.ts.

Resolved by f8a5ed4de.
Done 2026-12-01: f8a5ed4de redmain:fix writes a status with an explicit outcome on every pass, test in tests/repo/redmain-fix-status.test.ts
