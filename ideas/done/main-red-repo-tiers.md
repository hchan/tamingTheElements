---
status: done
priority: high
added: 2026-12-12
---

# Fix red repo tests on main: test tiers, touched-specs orphans, entry static imports

## Problem

Three tests/repo tests are red on main: test-tiers (two new e2e specs lack a tier), touched-specs (6 orphan specs, max 5), and
entry-static-imports-no-sim (help -> help-moves -> hero-info -> guide-data statically reaches the @core barrel).

## Proposed fix

Add the two specs to tools/ci/test-tiers.json (P2, like their shot siblings); map orphan specs in tools/ci/touched-specs.json.
For the import chain, split the signature-trap helpers out of guide-data into a narrow module; it needs the arcade-traps flags and
owner ids exported from `@core/menu-index` (depcruise core-only-via-index forbids a deep import).

## Test

tests/repo/test-tiers.test.ts, touched-specs.test.ts, entry-static-imports-no-sim.test.ts.
