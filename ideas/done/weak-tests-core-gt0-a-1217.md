---
status: done
added: 2026-12-17
priority: low
---

# Weak tests: toBeGreaterThan(0) in src/core a-m (round A)

Replaced `toBeGreaterThan(0)` with exact deterministic values in src/core/data: chapters-settings (difficultyEnum 5), characters (text.characters 14, text.abilities 30), ambient-effects (rain trim 25, wind drift 5). Mutation-checked (constant changed, fixture entry deleted; all reverted). Skipped as open-ended or semantically ">0": compare.test, index SIM_VERSION, power-points ringOf, scripted-ai match tests.
