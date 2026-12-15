---
status: done
added: 2026-12-15
priority: medium
---

# Guard: slow or fixed-tick e2e specs must set their own timeout

playwright.config.ts has `timeout: 60_000` and no global value above it; the nightly of 2026-12-15 had 3 timeouts at that default. `tests/repo/e2e-shot-timeout.test.ts` fails a spec that uses fixedTick / headless-fixed-tick helpers, or has 30 s or more per test in tools/ci/e2e-durations.json, with no test.setTimeout, test.slow() or `timeout:`. Measured offender: terrain-chips-water.spec.ts (72 s over 2 tests), fixed with test.setTimeout(180_000). ALLOWLIST empty. Scope restricted: the 90 specs using `screenshot(` are not all flagged (20 s entries in the durations file are rounded defaults); raise coverage by lowering SLOW_SEC_PER_TEST once durations are re-recorded.
