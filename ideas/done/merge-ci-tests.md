---
status: done
added: 2026-11-27
---

# Merge gap-ci test branches

Test-only tests/repo additions for tools/ci helpers, both queued. Touches src/core or goldens: no. Shared files: no. Duplicates: none.

- wt-gap-ci9 (56f31024): tests defaultRemote, newId, hitLine.
- wt-gap-ci11 (d34b8d36): tests fnv1a, defaultE2ePort range, remoteAlias env path.

Next step: merge via merge:queue.

Shipped: cherry-picked gap-ci9, gap-ci11 test files into tests/repo (2 files, all cases kept).
