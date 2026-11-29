---
status: done
added: 2026-11-29
---

# Delete the one-off tools/ci/split-main-css.ts

sim: no | size: small | blocked-by: none

tools/ci/split-main-css.ts was a one-off whose idea is done and nothing references it (git grep first). Delete it and any test or doc line naming it; keep lint and depcruise green. If docs/REPO-MAP.md names it, report instead of editing (shared file).

Evidence (2026-11-29): commit cf3974c7a; tools/ci/split-main-css.ts no longer exists.
