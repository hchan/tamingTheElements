---
status: idea
added: 2026-12-21
sim: no
size: S
priority: high
class: process
---

# Trim tests/e2e/hero-scale.spec.ts wall time (e2e 30 min goal)

`tests/e2e/hero-scale.spec.ts` took 190 s in the last recorded full run (stale Dec 2 numbers in `tools/ci/e2e-durations.json`). It boots the arcade arena three times (one scale smoke, two wall tests). Cut its wall time by at least 40 % by sharing one boot across the cases, without losing coverage of any behaviour that has no unit test.
