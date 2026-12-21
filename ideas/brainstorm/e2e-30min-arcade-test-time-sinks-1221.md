---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# Find where arcade-defence e2e tests spend their 4-8 s each

A profile showed a warm arena-demo boot takes about 1.5 s (asset preload about 0.65 s), yet each test in `tests/e2e/arcade-defence.spec.ts` takes about 4-8 s. Candidates: the lazy arcade chunk, menu-to-match navigation, round-1 intro stepping, fixed waits, frame cost under load. Instrument one test and the helpers it uses, write a per-phase table, and fix any shared-helper cost (keep only if green and at least 15% faster on two specs).
