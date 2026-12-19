---
status: idea
added: 2026-12-18
priority: low
sim: no
---

# pickShowcase mutants survive the 1218ay audit test

Mutation audit of `pickShowcase` in src/ui/screens/showcase-data.ts found two survivors that
src/ui/screens/showcase-data-audit-1218ay.test.ts does not kill:

- `rnd() < 0.5` mutated to `rnd() < 2` (the coin flip becomes always true).
- the pool-empty fallback `length === 0` mutated to `length === 1` (a one-item pool wrongly falls back).

Test to add (in the same audit test file or a sibling): drive `pickShowcase` with a stub `rnd` that
returns 0.9 and assert the branch taken when `rnd() >= 0.5` (the mutant would take the other one);
and a pool of exactly one item, asserting that item is returned and the fallback is not used.

Acceptance: both sed mutants fail at least one assertion; the unmutated file passes the file's
tests; no production change.
