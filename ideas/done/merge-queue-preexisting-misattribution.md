---
status: done
added: 2026-11-29
---

# merge:queue misattributes new failures as pre-existing

`merge:queue` printed "cheap check FAIL (pre-existing: also fails on the parent)" for a merge whose own new test file had the eslint error.
Cause: `redVerdict` compared only whether the failing step (for example `pnpm exec eslint <changed files>`) passed on the parent; the same step failing
on the parent for another reason counted as pre-existing, hiding the merge's new errors.

Fix: `failureSignatures` (tools/ci/merge-queue-pure.ts) extracts `file: message` for eslint and tsc errors from both runs; `preexistingVerdict` keeps the
merge as pre-existing only if every merged signature also fails on the parent and its file is not in the merge's changed files, otherwise the merge is
reverted. Output with no parsable signatures keeps the old step-level rule. Test: tests/repo/merge-queue-preexisting.test.ts.
