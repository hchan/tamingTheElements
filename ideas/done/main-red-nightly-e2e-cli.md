---
status: done
priority: high
added: 2026-12-12
---

# Main red: nightly-e2e-cli corrupt-status test sees git calls

## Problem

The nightly-e2e-cli corrupt-status test failed on main: collect made git calls it did not expect.

## Proposed fix

Skip the `^{tree}` lookup when the sha is empty; expect the one intentional `rev-parse main` call.

## Test

The corrupt-status test expects exactly one `rev-parse main` call; a new test pins that no `^{tree}` call is made.

Cause: the shadow-evidence writer in collect (nightly-e2e.ts) looks up `git rev-parse main` before bailing on a corrupt status, then `treeOf` built `^{tree}` from an empty sha. Fix: treeOf returns '' for an empty sha; the test now expects exactly the one `rev-parse main` call (the evidence lookup is intentional) and a new test pins no `^{tree}` call.
