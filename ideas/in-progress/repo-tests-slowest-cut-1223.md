---
status: in-progress
added: 2026-12-23
priority: high
class: process
---

# Cut the slowest tests/repo files

A full `tests/repo` vitest project run takes about 830-950 s on the Mac under load (4038 suites) and hits every merge that falls back to
the whole project plus gate:commit. Profile the 10 slowest files, cut the top ones without losing an assertion (import and call instead
of spawning `pnpm exec tsx`, keep one spawn smoke per CLI, share setup, shrink fixtures).
