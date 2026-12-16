---
status: done
added: 2026-12-15
priority: medium
Sim: no
---

# builder:result requires --failing-first

A missing `--failing-first` used to print a warning and write `failing first: MISSING`. It now exits 2 with the usage line and writes no
result file; `--failing-first <test id> n/a "<reason>"` stays the explicit opt-out. `wp-implementer.md` step 10 no longer says MISSING.
Tests: `tests/repo/builder-result-failing-first.test.ts`; other builder-result CLI tests now pass the flag.
