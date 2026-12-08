---
status: done
added: 2026-11-30
sim: no
size: S
---

# online-result-sleeps-to-poll

tests/e2e/online-result.spec.ts has fixed sleeps (lines ~228, 260, 262, 280). Replace with expect.poll on __TTE__.state().tick, then lower its SLEEP_ALLOW entry in tests/repo/e2e-raw-waits.test.ts from 5 to 1. Do together with e2e-waitup-poll-helper (same spec). Run the spec via pnpm e2e.
