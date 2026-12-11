---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# runs:tail: validate --n

`--n 0` and `--n abc` printed the whole ledger, `--n -5` dropped the 5 oldest, always rc 0. Require an integer >= 1, else print a usage line and return 2 (tools/ci/run-ledger-verify.ts, tests/repo/run-ledger-verify.test.ts).
