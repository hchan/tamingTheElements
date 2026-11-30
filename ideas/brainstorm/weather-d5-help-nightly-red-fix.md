---
status: brainstorm
priority: HIGH
---
# Fix the nightly red: weather-d5-help.spec.ts "Help lists the Sky lesson without banned words"

Found by `pnpm nightly:status` (full e2e at c4cabb0: 9 failed, 0 recorded as known-red). The spec was touched since by ceed448.

Do: rerun `pnpm e2e -- tests/e2e/weather-d5-help.spec.ts` on current main (PC router, no Mac), read the failure, fix the Help text or the spec (player-facing words rule: no Classic, Arcade, ruleset, Capture), rerun until green, add a test that fails without the fix. If it already passes, record that and close; if it is a flake, repeat runs before and after.

Files: tests/e2e/weather-d5-help.spec.ts and the Help text it reads (no sim, no shared files).
