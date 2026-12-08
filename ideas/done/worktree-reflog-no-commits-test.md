---
status: done
added: 2026-12-01
---

# Pin reflogHasNoCommits and orphanRemovable

## Problem

`reflogHasNoCommits` and `orphanRemovable` in `tools/dev/worktree-classify.ts` decide whether a worktree may be cleaned, and no test names either. A regex tweak (for example dropping `(` after `commit`, which matches the `commit (initial):` reflog line) would silently let worktrees with own work count as empty.

## Proposed fix

Add `tests/repo/worktree-classify-reflog.test.ts` with fixed reflog strings in the real `<old> <new> <name> <<email>> <epoch> <tz>\t<message>` format; no real worktree is touched.

## Test

reflogHasNoCommits: `commit:` false, `commit (initial):` false, only `branch: Created` true, empty true. orphanRemovable: `[]` true, ORPHAN_REGENERABLE entries true, unknown entry false. Mutation: remove `(` from the regex; the initial-commit case must fail.
