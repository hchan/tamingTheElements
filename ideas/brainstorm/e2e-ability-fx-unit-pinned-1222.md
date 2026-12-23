---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Drop ability-fx e2e tests whose assertions unit tests already pin

Owner priority: faster full e2e. Remove tests in tests/e2e/ability-fx.spec.ts whose every assertion is covered by unit tests
(src/game/fx/ability-aura*.test.ts etc.); keep any test with an uncovered assertion. Acceptance: summed test time drops 30% or more.
