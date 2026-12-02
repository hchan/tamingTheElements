---
status: done
added: 2026-12-01
sim: no | size: small
---

# nightly:status verdict line: age of origin/main

origin/main has not moved since 2026-11-28 (4759 commits behind) but the verdict line gives only a commit count. Add "origin/main last moved <YYYY-MM-DD> (N days ago)" (hours under a day), taken from the committer date of the origin/main tip (local, no fetch, no remote URL).

Files: tools/ci/nightly-status.ts (verdictLine, originAgeText), caller tools/ci/nightly-e2e.ts (verdictLineOf), tests/repo/nightly-status-verdict-age.test.ts.
Test: verdictLine with an origin date 4 days old includes "4 days ago"; absent input prints no age.
