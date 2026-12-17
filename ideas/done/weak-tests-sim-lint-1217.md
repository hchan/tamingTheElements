---
status: in-progress
added: 2026-12-17
priority: low
---
# Weak tests in tests/sim, tests/lint, tests/browser (weak-tests-sim-lint-1217)

Only one weak-only assertion found: `expect(err?.cause).toBeInstanceOf(Error)` in
tests/sim/ability-usage-load-compare.test.ts. Now asserts the cause is the ENOENT errno error naming the path.
Mutation: dropping `{ cause: e }` at tools/sim/ability-usage.ts:319 fails the test (reverted).
