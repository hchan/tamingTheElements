---
status: done
priority: low
added: 2026-12-08
---

# gate-commit-stamps-shape

`recentCommitStamps` (tools/ci/gate-git.ts) cast each stamp to `{totalSec:number}` and rethrew on bad JSON; a null or non-numeric `totalSec` crashed `hookMayRunT1` or gave a NaN median. Skip stamps that fail to parse or lack a finite `totalSec`, as `readStamp` does. Test in tests/repo/gate-git-dirty-paths-stamp.test.ts.
