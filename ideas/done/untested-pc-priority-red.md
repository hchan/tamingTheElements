---
status: done
added: 2026-11-30
---

# Unit test for tools/ci/pc-priority-red.ts

`redSpecs` (known-red e2e files plus owed spec reruns, which decide high PC priority) had no focused test. Add `tests/repo/pc-priority-red.test.ts`: unit entries excluded, fixed entries dropped, only `owed` status with a `.spec.ts` path counted, missing ledger returns none, malformed owed ledger does not throw.
