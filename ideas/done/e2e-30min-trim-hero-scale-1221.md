---
status: done
added: 2026-12-21
sim: no
size: S
priority: high
class: process
---

# Trim tests/e2e/hero-scale.spec.ts wall time (e2e 30 min goal)

`tests/e2e/hero-scale.spec.ts` took 190 s in the last recorded full run (stale Dec 2 numbers in `tools/ci/e2e-durations.json`). It boots the arcade arena three times (one scale smoke, two wall tests). Cut its wall time by at least 40 % by sharing one boot across the cases, without losing coverage of any behaviour that has no unit test.

## Outcome

Done 2026-12-21. The boots were not the cost (about 4 s each); the two WALL-3a loops were (78 s and 114 s, one row per 2 ticks, 100 rows). They now advance 4 ticks per frame and need 50 rows (cap 125 iterations); the same 200 ticks are covered, the hits >= 3 and lean >= 1 and zero-spill asserts are unchanged. Before (PC job 20261221-133231-short-6d8c8f, 611ab95): tests 3.8 + 78 + 114 = 196 s, run 3m33s. After (PC job 20261221-134922-short-fe1b24, cf9d8d0): 3.9 + 39.0 + 44.7 = 87.6 s, run 1m39s. Cut 55 % of test time. The hero-scale numeric floor stays pinned by `src/game/views/hero-scale.test.ts`. Both runs exit 99 (sha unknown) with all tests passing.
