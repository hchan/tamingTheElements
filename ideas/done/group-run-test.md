---
status: done
added: 2026-11-29
---

# Test for group-run

sim: no | size: small | blocked-by: none

tools/ci/group-run.ts (47 lines) has no test. Read it first, then add tests/repo/group-run.test.ts checking how exit codes combine.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-8.md.
