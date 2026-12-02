---
status: done
added: 2026-12-02
---

# readStamp accepts JSON that is not an object

## Problem

`readStamp` in tools/ci/gate-git.ts returns whatever `JSON.parse` yields, so a stamp file containing `null` or `42` is returned as a Stamp (null or a number) instead of undefined. Callers that read `stamp.schema` would throw on null, and a number is a silent wrong value. Pinned by the `it.fails` tagged `KNOWN-BUG:read-stamp-non-object` in tests/repo/gate-git-dirty-paths-stamp.test.ts.

## Proposed fix

After parsing, return undefined unless the value is a non-null object with `schema === 1`. tools/ci/gate-git.ts was frozen for the test WP, so this is a separate change.

## Test

Flip the `it.fails` to `it` in tests/repo/gate-git-dirty-paths-stamp.test.ts and add a case for an object with a wrong schema.
