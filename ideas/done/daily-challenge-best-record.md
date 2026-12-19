---
status: done
added: 2026-12-10
priority: medium
---

# Daily challenge best record (second slice)

Parent: [game-modes-survival-daily-ladder](../in-progress/game-modes-survival-daily-ladder.md) (stays open).

What shipped: src/game/platform/daily-challenge-record.ts, a local best-result store under `tte.dailyChallengeBest` (built like hero-lesson-done.ts, injectable storage). `recordDailyResult(dateUtc, { won, timeSec })` keeps the best per date (a win beats a loss, then the lower time); `dailyBest(dateUtc)` returns it or undefined. Bad JSON, a malformed date (same check as `dailyChallenge`, copied because the depcruise rule platform-is-leaf forbids importing app) and a throwing storage are ignored. Tests in daily-challenge-record.test.ts. Nothing imports it yet: no menu entry (owner-gated).
