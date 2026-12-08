---
status: done
added: 2026-11-30
---

# Owed-reruns test count (1130 duplicate)

Reported red ("expected 5 to be >= 7") was already fixed on main by owed-reruns-ledger-floor-test (116fd8061): the test asserts only that the ledger parses (loadOwed/parseOwed validate fields and status) and has unique specs. Verified at main 29d81f255: 4 of 4 pass. No further change needed; closed as already done.
