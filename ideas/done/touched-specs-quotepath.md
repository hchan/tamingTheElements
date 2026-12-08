---
status: done
added: 2026-12-02
---

# touched-specs changedFiles loses non-ASCII paths

## Problem

`changedFiles` in tools/ci/touched-specs.ts runs `git diff --name-only` and `git ls-files --others` without `-z`. Git C-quotes non-ASCII paths (for example `"src/\303\251.ts"`), so such a file is never mapped to its tests and the affected-test selection silently skips it. The sibling fix in check-pc.ts used `-z`.

## Proposed fix

Pass `-z` to the three git calls and split on NUL (same shape as `parseNulList`, empty entries filtered, no trim that would eat names with spaces).

## Test

tests/repo/touched-specs-quotepath.test.ts builds a throwaway git repo under `.scratch/` and runs `changedFiles` in a tsx subprocess: non-ASCII path verbatim, path with spaces, untracked file, deleted file, no duplicates.
