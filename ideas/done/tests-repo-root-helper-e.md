---
status: done
added: 2026-12-08
---

# tests/repo shared repoRoot helper (part e)

The four tests skipped in part c (tick-prompt, coord-tick, exit-code-docs-sync, pool-check-exit-propagation) now import `repoRoot as ROOT` from helpers/repo-root and build paths with join(ROOT, p) instead of concatenating onto a trailing-slash root.
