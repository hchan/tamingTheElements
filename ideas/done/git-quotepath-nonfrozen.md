---
status: done
added: 2026-12-02
---

# git name-only without -z drops non-ASCII paths (non-frozen tools/ci files)

## Problem
`git diff --name-only` and `git ls-files` without `-z` quote non-ASCII or special paths (`"a\303\251.ts"`), so the path matches nothing and the file is silently skipped by dirty-file, deploy-guard, bisect, clean-tree and queue-add checks. Found in tools/ci/gate-git.ts (dirtyPaths), mq-add.ts, deploy-pages.ts, redmain-bisect.ts, clean-tree-test.ts.

## Proposed fix
Pass `-z` and split on NUL in each of those call sites (frozen files gate.ts, merge-queue*, nightly-* are left to their own WP).

## Test
tests/repo/git-quotepath.test.ts: temp repo under .scratch with a file named with an accent; `dirtyPaths` returns the raw name (fails without -z).
