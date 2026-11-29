---
status: done
added: 2026-11-29
---

# Test for mq-runner

sim: no | size: small | blocked-by: none

tools/ci/mq-runner.ts (56 lines) has no test. Read it first, then add tests/repo/mq-runner.test.ts covering each exit path with fakes.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-8.md.
