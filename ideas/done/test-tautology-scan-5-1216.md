---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 5

Scope: src/core *.test.ts (tests only). Lone `toBeDefined`, `toBeTruthy` and `length > 0` checks replaced with content checks.

| file | fix |
|---|---|
| src/core/data/trap-text.test.ts | names and descriptions match capitalised, sentence-shaped patterns |
| src/core/data/hero-style-release.test.ts | released heroes' style is `melee` or `ranged` |
| src/core/sim/systems/arcade/super-roster.test.ts | each race super has an upper-case name |
| src/core/data/arcade-stun-rare.test.ts | found ability id equals the slug |
| src/core/sim/systems/death-swap-rest.test.ts | dead flag `toBe(EntityFlag.dead)` (2 places) |
| src/core/sim/systems/melee.test.ts | dead flag `toBe(EntityFlag.dead)` |
| src/core/agents/scripted-ai/arcade-kit.test.ts | found def id is `abyss-flash` |
| src/core/data/ambient-effects.test.ts | row has exactly two effect keys |

Proved red by mutation: a lower-cased trap name, an emptied super name. The hero-style mutation failed only older tests; the rest are tightenings.
