---
status: done
added: 2026-12-08
sim: no
size: S
priority: high
---

# commit-pipeline-n-flag test: use the git identity helper

tests/repo/git-fixture-identity.test.ts fails because tests/repo/commit-pipeline-n-flag.test.ts runs `git init` without the repo identity helper / user.email. Fix: use the helper like other tests.
