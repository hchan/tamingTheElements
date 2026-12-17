---
status: in-progress
added: 2026-12-17
priority: medium
---
# Idea front matter validated at write time

Goal: a small checker (pnpm idea:lint) that fails on status other than idea/in-progress/done, missing added or priority, run by gate:fast on changed ideas/ files. Why: status: brainstorm slipped in before and blocked pool:check claims. Files: tools/ci/idea-lint.ts plus test. Non-sim.
