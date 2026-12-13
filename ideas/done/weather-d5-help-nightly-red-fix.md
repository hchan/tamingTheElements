---
status: done
priority: HIGH
added: 2026-11-29
---
# Fix the nightly red: weather-d5-help.spec.ts "Help lists the Sky lesson without banned words"

Found by `pnpm nightly:status` (full e2e at c4cabb0: 9 failed, 0 recorded as known-red). The spec was touched since by ceed448.

Do: rerun `pnpm e2e -- tests/e2e/weather-d5-help.spec.ts` on current main (PC router, no Mac), read the failure, fix the Help text or the spec (player-facing words rule: no Classic, Arcade, ruleset, Capture), rerun until green, add a test that fails without the fix. If it already passes, record that and close; if it is a flake, repeat runs before and after.

Files: tests/e2e/weather-d5-help.spec.ts and the Help text it reads (no sim, no shared files).
Result (2026-11-30): already fixed by ceed448 (locator `^Sky\.` no longer also matches "Changing sky."). Rerun on current main (d5c6cc1 lane build) passed on the PC, 1 passed; the spec itself is the guard (it failed on the old locator). No code change.
