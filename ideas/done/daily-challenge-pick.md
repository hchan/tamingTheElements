---
status: done
priority: medium
added: 2026-12-14
sim: no
size: S
---

# daily-challenge-pick

Goal: Add `todayUtc(nowMs)`, which returns the UTC date as `YYYY-MM-DD` the same way `online-ladder.ts` does. Add `dailyPick(dateUtc)`, which returns an `ArcadePick` taken from `dailyChallenge(dateUtc).seed`:

Files: src/game/app/daily-pick.ts (new), src/game/app/daily-pick.test.ts (new)

Test: The same date gives the same pick twice; two dates give different seeds; the enemy is never the player's hero; the stage is always one of `STAGE_CHOICES`; `todayUtc(0) === '1970-01-01'`; a bad date throws (as `dailyChallenge` does).

Acceptance: gate:fast green; depcruise clean; not wired to anything. The pick depends on the live roster, so a new hero release changes later days' picks. Record that as a known limit in the file comment.
