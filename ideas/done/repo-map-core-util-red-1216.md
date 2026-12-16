---
status: done
added: 2026-12-16
sim: no
priority: high
---

# REPO-MAP missing src/core/util

tests/repo/repo-map.test.ts was red because docs/REPO-MAP.md did not mention the new directory `src/core/util/` (only a mutation-probe test, added by 1a7ecf5bd). Fixed with one REPO-MAP row.
