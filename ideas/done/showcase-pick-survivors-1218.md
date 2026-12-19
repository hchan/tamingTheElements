---
status: done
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

## Outcome (2026-12-19)

Both `rnd() < 0.5` sites (floater Wispera gate, flip coin) are now killed by two new tests. The `length === 0` -> `length === 1` mutant is
EQUIVALENT: an exhaustive search (all slot lists up to 4 slots, 20000 seeds; up to 6 slots, 400 seeds) found no pickShowcase output that
differs, because a strict pool of exactly one item never occurs with this hero table, and a non-strict one-item pool falls back to the same set.
