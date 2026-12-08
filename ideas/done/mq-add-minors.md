---
status: done
added: 2026-11-30
---

# mq-add minors (tools/ci/mq-add.ts)

- (a) A fast-forwarded branch tip is recorded as `empty` instead of merged.
- (b) `statusFileName` maps `a/b` and `a_b` to the same file; make the mapping injective.
- (c) A `mkdirSync`/`writeFileSync` failure crashes mq-add instead of returning rc 69.
- (d) The real git-parsing dependencies in `tools/ci/mq-add.ts` have no test.

Each gets a test that fails without its fix.
