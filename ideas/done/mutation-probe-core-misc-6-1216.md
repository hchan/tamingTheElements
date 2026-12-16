---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Mutation probe: remaining src/core helpers, batch 6 (mutation-probe-core-misc-6-1216)

27 hand mutations in math/aabb, math/dir8, math/compare, rules/damage, rules/progression, rules/opponents and save/validate, each run against the new `src/core/misc-6-mutation-probes.test.ts`. The sibling tests let 18 of them through (cases added to the new file, red under each mutation, green clean): aabb edge inclusivity per axis, dir8 sign use, compare sign, advantage/disadvantage swap, damageDealt min, heal multiplier, levelMult negative clamp, capturable boundary, abilitiesFor chapter, xpForWin offset, player difficulty division, practiceOpponent first hero, checkSave range ends, key binding limits, nameToSlug global flag.

Equivalent, no test: damage `< 0` -> `<= 0` (0 either way), heal `>` -> `>=` (same value), levelFromXp `<` -> `<=` at 5/20/50 (the formulas meet there), applyXp `<=` -> `<` (same result at the cap), portalOpponent `?? 100` fallback (chapter 4 always exists). No production file changed; every mutation reverted.
