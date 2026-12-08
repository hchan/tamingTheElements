---
status: done
added: 2026-12-02
---

# Test dirtyPaths and readStamp in tools/ci/gate-git.ts

## Problem

`dirtyPaths` and `readStamp` in tools/ci/gate-git.ts decide which files the gate treats as changed and whether a stored stamp counts as a green result. Neither has a test. A parse regression (rename shown as one path, path with spaces split, corrupt stamp read as valid) would silently pass or fail the gate, and a silent check counts as red.

## Proposed fix

Add tests/repo/gate-git-dirty-paths-stamp.test.ts that builds a throwaway git repo under the worktree `.scratch/` (neither function takes an injected runner; both shell out to git or read `<git-common-dir>/tte-gate`). No change to tools/ci files.

## Test

Cover modified, untracked, renamed (reported as delete plus add, since `--no-renames`), a path with spaces, a clean tree (empty output), and stamps present, missing, truncated and empty. Mutation: break one parse branch of `dirtyPaths` and see a case fail. Finding: `readStamp` returns `null` or a number for a stamp file containing `null` or `42`, which is not a Stamp; recorded as `it.fails` in the test. The fix belongs in a follow-up (tools/ci/gate-git.ts is frozen for this WP).
