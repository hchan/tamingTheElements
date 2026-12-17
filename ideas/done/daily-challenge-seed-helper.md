---
status: done
added: 2026-12-10
priority: medium
---

# Daily challenge seed helper (first slice)

Parent: [game-modes-survival-daily-ladder](../in-progress/game-modes-survival-daily-ladder.md) (stays open).

What shipped: `dailyChallenge(dateUtc)` in src/game/app/daily-challenge.ts returns `{ seed, label }`, the seed an FNV-1a uint32 of `YYYY-MM-DD` (integer math only), and `dailyShareLine(label, result)` builds the shareable result text. Tests in src/game/app/daily-challenge.test.ts. Nothing imports it yet: no menu entry (owner-gated), no sim modifiers (need a SIM_VERSION bump).
