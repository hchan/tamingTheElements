---
status: done
added: 2026-11-29
---

# nightly:status counts 9 failures but names only 2

`pnpm nightly:status` reports 9 failed tests yet lists 2. Owner rule "gate red needs detail": every red must show file and title. Find the parser gap in tools/ci/nightly-status.ts, list all failures, add a 9-failure fixture test that fails before the fix.

Done: merged on main as 70d5b2c3a Merge Merge Nightly status lists all failures (nightly-red-list-incomplete-9-vs-2).
