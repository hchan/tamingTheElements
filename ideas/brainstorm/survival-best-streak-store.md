---
status: idea
priority: medium
added: 2026-12-14
sim: no
size: S
---

# survival-best-streak-store

Goal: A local best-streak store copying src/game/platform/daily-challenge-record.ts: key `tte.survivalBest`, `survivalBest(store?)` returns the best win count or 0, `recordSurvivalWins(wins, store?)` keeps only a higher non-negative integer, uses `safeLocalStorage()`, survives storage errors and bad JSON, no Date.

Files: src/game/platform/survival-best.ts (new), src/game/platform/survival-best.test.ts (new), tests/repo/no-orphan-game-modules.test.ts

Test: survival-best.test.ts with `src/game/platform/memory-store-kit.ts` covers empty store gives 0, a higher value replaces, a lower or equal one does not, negative, fraction and NaN are ignored, corrupt JSON gives 0, and a throwing setItem does not throw.

Acceptance: `gate:fast` is green; the module is allowlisted in `ALLOWED` as 'dark helper, Survival button not wired yet' so the orphan guard passes.
