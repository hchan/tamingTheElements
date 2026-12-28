---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Find why the arena canvas never appeared once in a full browser run

## Goal

In the full run on f14bd4e the arena smoke spec failed once waiting for `#game canvas` and passed on retry. Find the cause from evidence, then fix the product, the test setup, or nothing.

## Files

- `tests/e2e/arena-smoke.spec.ts`
- `tests/e2e/support/transient-nav.ts`
