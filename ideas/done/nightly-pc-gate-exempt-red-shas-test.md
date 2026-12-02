---
status: done
added: 2026-12-02
---

# Test exemptRedShas

## Problem

`exemptRedShas(statusDir)` in `tools/ci/nightly-pc-gate.ts` decides which PC-gate red shas the 02:00 push ignores. It has no test. A silent detection path is red, so an over-broad exemption (for example exempting `real` reds) would hide failures and let a bad night push.

## Proposed fix

No source change. Add file-based tests: write a `pc-gate-status.json` into a fresh directory per case and call `exemptRedShas(dir)`.

## Test

`tests/repo/nightly-pc-gate-exempt-red-shas.test.ts`: missing file, unparseable JSON, non-object value, missing sha, missing or null redClass, non-string verdict, verdict `real` returns an empty set, verdict `flaky` with a sha returns Set([sha]). Mutation: exempt `real` or everything, a case must fail.
