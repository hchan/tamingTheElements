---
status: done
added: 2026-11-27
---

# Merge fix-repo-reds branch

Finished fix for 8 stale repo tests, queued in a chain. Touches src/core or goldens: no. Shared files: no REPO-MAP, but edits tools/ci/known-red.json and tests/repo (6 files). Duplicate: no.

- wt-fix-repo-reds (58b43c3d): fixes moved idea paths, stun status and hook wording in repo tests; updates known-red.json.

Next step: merge via merge:queue (risk row, gate:commit first).

What shipped: already on main by other commits (hook wording REFILL NOW, roster24 done/ paths, stun status in-progress, epic links); wt-fix-repo-reds is stale and was not merged.
