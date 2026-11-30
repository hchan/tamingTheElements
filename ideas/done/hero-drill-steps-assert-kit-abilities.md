---
status: done
added: 2026-11-29
---

# Hero drill test: assert steps only reference abilities in the hero's kit

Extend `src/game/app/hero-drill-steps.test.ts` so that for every hero, each drill step that names an ability references only abilities present in that hero's kit. This catches drills that tell the player to use an ability the hero does not have.

Acceptance: the test fails if a step references an ability outside the hero's kit.

Shipped in 034b71f93 (src/game/app/hero-drill-steps.test.ts).
Shipped: commit 034b71f93 on main.
