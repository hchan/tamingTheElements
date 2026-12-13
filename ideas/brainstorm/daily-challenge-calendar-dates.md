---
status: idea
added: 2026-12-12
priority: low
---

# Daily challenge: reject impossible calendar dates

Both date checks accept impossible dates (2026-02-30, 2026-04-31, 2025-02-29) because they only test day 1..31; a negative `timeSec` also passes `isResult`.

- **Files:** src/game/platform/daily-challenge-record.ts, src/game/app/daily-challenge.ts, src/game/platform/daily-challenge-record.test.ts
- **Goal:** export an integer-only `isDailyDate(dateUtc)` (days per month, Gregorian leap rule, no Date object) from the platform module; use it in `validDate` and `dailyChallenge` (still throws "month or day out of range"); `isResult` rejects `timeSec < 0`. Platform stays a leaf.
- **Test:** isDailyDate true for 2024-02-29 and 2000-02-29, false for 2025-02-29, 1900-02-29, 2026-02-30, 2026-04-31; recordDailyResult('2026-02-30') stores nothing; timeSec -1 ignored; dailyChallenge('2026-02-30') throws.
- **Acceptance:** existing daily tests pass; depcruise clean; gate:fast green; nothing wired to a menu. No sim.
