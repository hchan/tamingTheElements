---
status: done
added: 2026-12-01
---

# Split tools/dev/worktree-prune.ts

## Problem

`tools/dev/worktree-prune.ts` is 349 lines and mixes pure parsing (git porcelain list, CLI flags, path matching) with git and filesystem effects, so the pure part is only testable through the whole module.

## Proposed fix

Move `WorktreeEntry`, `PruneOptions`, `DEFAULT_MAX`, `parseWorktreeList`, `parseArgs` and `underPath` into `tools/dev/worktree-prune-parse.ts`. `worktree-prune.ts` re-exports the public names, so imports and `tests/repo/worktree-prune.test.ts` stay unchanged. No behaviour change.

## Test

`tests/repo/worktree-prune-parse.test.ts` covers the moved functions directly (porcelain parsing of locked/prunable/detached/bare entries, flag parsing and errors, whole-path matching). Mutation check: break one moved function and the test fails.
