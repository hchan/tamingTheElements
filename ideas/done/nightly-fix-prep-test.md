---
status: done
added: 2026-11-29
---

# Test for nightly-fix-prep

sim: no | size: small | blocked-by: none

tools/ci/nightly-fix-prep.ts (195 lines) has no test. Add tests/repo/nightly-fix-prep.test.ts with fake deps: a failed git worktree add or pnpm install always yields a non-empty reason after the 'could not prepare the fix worktree' prefix (last night's blocker had no reason). If a bug shows, fix it with the test.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-8.md.
