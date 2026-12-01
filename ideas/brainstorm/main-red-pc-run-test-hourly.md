---
status: idea
added: 2026-11-30
---

# Main red: tests/repo/pc-run.test.ts uses StoredStatus.hourly that does not exist

On main 0a5895392, `tsc -b` fails: tests/repo/pc-run.test.ts(7,121) TS2339 Property hourly does not exist on type StoredStatus, and eslint no-unsafe-assignment at 7:94. Added by e6251f7ba (pc-run-record). Fix the test or the type; found while running gate:commit for nightly-sim-npm-script.
