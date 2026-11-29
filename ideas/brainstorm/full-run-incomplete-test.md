---
status: brainstorm
added: 2026-11-29
---

# Test fullRunIncomplete

sim: no | size: small | blocked-by: none

Cover fullRunIncomplete in tools/ci/nightly-fix-logic-judge.ts (used by nightly-fix-attempt.ts, no test). New tests/repo/nightly-fix-full-run-incomplete.test.ts: fewer specs than pre gives an 'N specs ran' message; stats.interrupted>0 gives 'the run was interrupted'; skipped rose gives a message; equal or more with same skipped gives ''; null or garbage pre/post treated as zeros.
