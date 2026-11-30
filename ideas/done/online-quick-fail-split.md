---
status: done
added: 2026-11-29
---

# Online quick failure decisions split

sim: no | size: small | blocked-by: none

Move failure decisions (src/game/app/online-quick.ts ~124, 133-143, 154-155) into new online-quick-fail.ts: failurePlan(f), restSeconds(ms), rejectState(reason). Tests online-quick-fail.test.ts: which failures close the connection (network, bad-response, not-configured, update); resting shows as failed; simVersion reject means update; restSeconds(0)=1, restSeconds(1001)=2. Do not put it in online-quick-logic.ts.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-6.md.
