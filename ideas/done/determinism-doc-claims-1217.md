---
status: done
added: 2026-12-17
priority: medium
---

# Check docs/DETERMINISM.md claims against the source

Checked tick rate, RNG streams and seeding, allowed and banned APIs against `eslint.config.js`, the lint tests, the
`SIM_VERSION` location and the golden regeneration command. All held; one gap fixed (the doc now names `TICK_MS` in
`src/core/data/types.ts`). `tests/repo/determinism-doc-claims.test.ts` pins them. Stun-cap, super-freeze and rest-hazard
claims are covered by existing tests and skipped.

Closed 2026-12-19: shipped in 7bfa9cfd4
