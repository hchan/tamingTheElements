---
status: done
added: 2026-11-29
---

# Tour won summary dom test

sim: no | size: small | blocked-by: none

New src/game/app/tour-won-summary.dom.test.ts: #tourEnding has 'Stages cleared: 9 of 9' and 'Continues used: 2 of 3'; Main Menu links to #main; #tourAgain focused, click clears saved run and shows #tourPick. Mirrors tests/e2e/tour-win.spec.ts:16-25; tour.ts:248,253.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-7.md.
